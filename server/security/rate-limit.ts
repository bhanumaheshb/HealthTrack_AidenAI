import type { RequestHandler } from 'express';

/** Per-process throttle for this single-server app; bounded state, no passwords retained. */
export function rateLimit(limit: number, windowMs = 15 * 60 * 1000): RequestHandler {
  const buckets = new Map<string, { count: number; expiresAt: number }>();
  return (req, res, next) => {
    const now = Date.now();
    for (const [key, bucket] of buckets) if (bucket.expiresAt <= now) buckets.delete(key);
    const key = req.ip ?? 'unknown';
    const bucket = buckets.get(key) ?? { count: 0, expiresAt: now + windowMs };
    if (!buckets.has(key) && buckets.size >= 10_000) {
      res.status(429).json({
        error: { code: 'RATE_LIMITED', message: 'Too many requests. Please try again shortly.' },
      });
      return;
    }
    bucket.count++;
    buckets.set(key, bucket);
    if (bucket.count > limit) {
      res.setHeader('Retry-After', String(Math.ceil((bucket.expiresAt - now) / 1000)));
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many attempts. Please try again in a few minutes.',
        },
      });
      return;
    }
    next();
  };
}
