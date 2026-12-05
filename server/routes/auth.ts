import { Router, type Response } from 'express';
import { randomBytes } from 'node:crypto';
import {
  changePasswordSchema,
  loginSchema,
  profileSchema,
  registerSchema,
} from '../../shared/auth.js';
import { AuthRepository } from '../repositories/auth-repository.js';
import { hashPassword, verifyPassword } from '../security/passwords.js';
import { currentUser, endSession, requireUser, startSession } from '../security/sessions.js';
import { rateLimit } from '../security/rate-limit.js';
import type { ZodError } from 'zod';

function invalid(res: Response, error: ZodError) {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) fields[String(issue.path[0] ?? 'body')] ??= issue.message;
  res.status(400).json({
    error: {
      code: 'VALIDATION_ERROR',
      message: 'Please check your details and try again.',
      fields,
    },
  });
}
export function authRoutes(repository: AuthRepository) {
  const router = Router();
  const dummyHash = hashPassword(randomBytes(32).toString('hex'));
  router.get('/session', (_req, res) => {
    res.json({ user: res.locals.user ?? null });
  });
  router.post('/register', rateLimit(10), async (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      invalid(res, parsed.error);
      return;
    }
    const { name, email, password } = parsed.data;
    const passwordHash = await hashPassword(password);
    // Check after hashing, then insert without yielding so concurrent signups cannot race the UNIQUE constraint.
    if (repository.findByEmail(email)) {
      res.status(409).json({
        error: {
          code: 'EMAIL_UNAVAILABLE',
          message: 'An account already uses this email. Sign in or use another address.',
          fields: { email: 'This email is already in use.' },
        },
      });
      return;
    }
    const user = repository.create(name, email, passwordHash);
    startSession(req, res, repository, user.id);
    res.status(201).json({ user });
  });
  router.post('/login', rateLimit(20), async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      invalid(res, parsed.error);
      return;
    }
    const user = repository.findByEmail(parsed.data.email);
    const correct = await verifyPassword(
      parsed.data.password,
      user?.passwordHash ?? (await dummyHash),
    );
    if (!user || !correct) {
      res.status(401).json({
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'The email or password is incorrect. Please try again.',
        },
      });
      return;
    }
    startSession(req, res, repository, user.id);
    const { passwordHash: _passwordHash, ...profile } = user;
    res.json({ user: profile });
  });
  router.post('/logout', (req, res) => {
    endSession(req, res, repository);
    res.json({ message: 'You have been signed out.' });
  });
  router.patch('/profile', requireUser, (req, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) {
      invalid(res, parsed.error);
      return;
    }
    res.json({
      user: repository.update(currentUser(res).id, parsed.data),
      message: 'Your profile has been updated.',
    });
  });
  router.post('/password', requireUser, rateLimit(10), async (req, res) => {
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      invalid(res, parsed.error);
      return;
    }
    const user = repository.findById(currentUser(res).id)!;
    if (!(await verifyPassword(parsed.data.currentPassword, user.passwordHash))) {
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Please check your current password.',
          fields: { currentPassword: 'This password is incorrect.' },
        },
      });
      return;
    }
    repository.changePassword(user.id, await hashPassword(parsed.data.newPassword));
    startSession(req, res, repository, user.id);
    res.json({ message: 'Password updated. Your other sessions have been signed out.' });
  });
  return router;
}
