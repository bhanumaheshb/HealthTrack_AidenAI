import express, { type ErrorRequestHandler } from 'express';
import { createSymptomSchema, patientIdSchema } from '../shared/symptoms.js';
import { buildTrends } from './domain/trends.js';
import { authRoutes } from './routes/auth.js';
import type { AuthRepository } from './repositories/auth-repository.js';
import { currentUser, requireUser, sessionMiddleware } from './security/sessions.js';
import type { SymptomRepository } from './repositories/symptom-repository.js';

/** App factory keeps HTTP behavior testable without opening the production database. */
export function createApp(repository: SymptomRepository, accounts: AuthRepository) {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    next();
  });
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.use(express.json({ limit: '16kb' }));
  // Browser mutations must originate from this app; SameSite cookies add a second layer.
  app.use('/api', (req, res, next) => {
    if (
      ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) &&
      (req.headers['sec-fetch-site'] === 'cross-site' ||
        (req.headers.origin && req.headers.origin !== `${req.protocol}://${req.get('host')}`))
    ) {
      res
        .status(403)
        .json({ error: { code: 'FORBIDDEN', message: 'Cross-site submissions are not allowed.' } });
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });
  app.use('/api', sessionMiddleware(accounts));
  app.use('/api/auth', authRoutes(accounts));
  app.use('/api/symptoms', requireUser);
  app.use('/api/patients', requireUser);
  app.use('/api/patients/:patientId', (req, res, next) => {
    const patient = patientIdSchema.safeParse(req.params.patientId);
    if (!patient.success) {
      res
        .status(400)
        .json({ error: { code: 'INVALID_PATIENT', message: 'Enter a valid patient ID.' } });
      return;
    }
    if (patient.data !== currentUser(res).id) {
      res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'You can only access your own health records.' },
      });
      return;
    }
    next();
  });
  app.post('/api/symptoms', (req, res) => {
    const parsed = createSymptomSchema.safeParse(req.body);
    if (!parsed.success) {
      const fields: Record<string, string> = {};
      for (const issue of parsed.error.issues)
        fields[String(issue.path[0] ?? 'body')] ??= issue.message;
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check the entry and try again.',
          fields,
        },
      });
      return;
    }
    if (parsed.data.timestamp && new Date(parsed.data.timestamp).getTime() > Date.now() + 60_000) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check the entry and try again.',
          fields: { timestamp: 'The time cannot be in the future.' },
        },
      });
      return;
    }
    if (parsed.data.patientId !== currentUser(res).id) {
      res.status(403).json({
        error: { code: 'FORBIDDEN', message: 'You can only log symptoms for your own account.' },
      });
      return;
    }
    const data = repository.create(parsed.data);
    res.status(201).json({ message: 'Your symptom has been logged.', data });
  });
  app.get('/api/patients/:patientId/symptoms', (req, res) => {
    const parsed = patientIdSchema.safeParse(req.params.patientId);
    if (!parsed.success) {
      res
        .status(400)
        .json({ error: { code: 'INVALID_PATIENT', message: 'Enter a valid patient ID.' } });
      return;
    }
    res.json({ data: repository.list(parsed.data) });
  });
  app.get('/api/patients/:patientId/trends', (req, res) => {
    const patient = patientIdSchema.safeParse(req.params.patientId);
    const timeZone = req.query.timeZone ?? 'UTC';
    if (!patient.success) {
      res
        .status(400)
        .json({ error: { code: 'INVALID_PATIENT', message: 'Enter a valid patient ID.' } });
      return;
    }
    try {
      if (typeof timeZone !== 'string' || timeZone.length > 100)
        throw new Error('Invalid timezone');
      new Intl.DateTimeFormat('en-US', { timeZone });
    } catch {
      res
        .status(400)
        .json({ error: { code: 'INVALID_TIME_ZONE', message: 'Choose a valid IANA timezone.' } });
      return;
    }
    res.json({ data: buildTrends(repository.list(patient.data), timeZone), timeZone });
  });
  app.use('/api', (_req, res) => {
    res
      .status(404)
      .json({ error: { code: 'NOT_FOUND', message: 'This API endpoint does not exist.' } });
  });
  const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    const httpError = error as { type?: string; status?: number };
    if (httpError.type === 'entity.too.large') {
      res
        .status(413)
        .json({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'This entry is too large.' } });
    } else if (httpError.type === 'entity.parse.failed') {
      res
        .status(400)
        .json({ error: { code: 'INVALID_JSON', message: 'The request must contain valid JSON.' } });
    } else {
      // Never log request bodies: symptom descriptions are sensitive.
      console.error('Unhandled API error:', error instanceof Error ? error.name : 'UnknownError');
      res.status(500).json({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'We could not save or load your data. Please try again.',
        },
      });
    }
  };
  app.use(errorHandler);
  return app;
}
