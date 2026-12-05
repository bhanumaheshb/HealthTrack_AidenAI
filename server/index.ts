import express from 'express';
import { resolve } from 'node:path';
import { openDatabase } from './database.js';
import { AuthRepository } from './repositories/auth-repository.js';
import { createApp } from './app.js';
import { SymptomRepository } from './repositories/symptom-repository.js';

const db = openDatabase(process.env.DATABASE_PATH ?? './data/healthtrack.sqlite');
const repository = new SymptomRepository(db);
const app = createApp(repository, new AuthRepository(db));
const port = Number(process.env.PORT ?? 3000);
let vite: Awaited<ReturnType<(typeof import('vite'))['createServer']>> | undefined;
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(resolve('dist')));
  app.get('/{*path}', (_req, res) => {
    res.sendFile(resolve('dist/index.html'));
  });
} else {
  const { createServer } = await import('vite');
  vite = await createServer({ server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
}
const server = app.listen(port, '127.0.0.1', () =>
  console.log(`HealthTrack is running at http://localhost:${port}`),
);
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => {
    // Close HMR sockets before waiting for the HTTP server to drain.
    await vite?.close();
    server.close(() => {
      db.close();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}
