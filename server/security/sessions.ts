import { createHash, randomBytes } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { User } from '../../shared/auth.js';
import type { AuthRepository } from '../repositories/auth-repository.js';

export const SESSION_COOKIE = 'healthtrack_session';
export const SESSION_DURATION = 7 * 24 * 60 * 60 * 1000;
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
export function readToken(req: Request): string | undefined {
  const value = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  return value && /^[a-f0-9]{64}$/.test(value) ? value : undefined;
}
function cookieOptions(req: Request) {
  return {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: req.secure || process.env.COOKIE_SECURE === 'true',
    path: '/',
  };
}
export function startSession(
  req: Request,
  res: Response,
  repository: AuthRepository,
  userId: string,
): void {
  const old = readToken(req);
  if (old) repository.deleteSession(tokenHash(old));
  const token = randomBytes(32).toString('hex');
  repository.createSession(tokenHash(token), userId, Date.now() + SESSION_DURATION);
  res.cookie(SESSION_COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_DURATION });
}
export function endSession(req: Request, res: Response, repository: AuthRepository): void {
  const token = readToken(req);
  if (token) repository.deleteSession(tokenHash(token));
  res.clearCookie(SESSION_COOKIE, cookieOptions(req));
}
export function sessionMiddleware(repository: AuthRepository) {
  return (req: Request, res: Response, next: NextFunction) => {
    const token = readToken(req);
    res.locals.user = token ? repository.sessionUser(tokenHash(token)) : undefined;
    next();
  };
}
export function requireUser(_req: Request, res: Response, next: NextFunction): void {
  if (!res.locals.user) {
    res.status(401).json({
      error: {
        code: 'UNAUTHENTICATED',
        message: 'Your session has ended. Please sign in again.',
      },
    });
    return;
  }
  next();
}
export function currentUser(res: Response): User {
  return res.locals.user as User;
}
