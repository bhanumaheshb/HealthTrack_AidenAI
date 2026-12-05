import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type { ProfileInput, User } from '../../shared/auth.js';

export interface UserRecord extends User {
  passwordHash: string;
}
const columns = 'id, name, email, phone, date_of_birth AS dateOfBirth, created_at AS createdAt';
export function publicUser(record: UserRecord): User {
  const { passwordHash: _passwordHash, ...user } = record;
  return user;
}

export class AuthRepository {
  constructor(private readonly db: DatabaseSync) {}
  findByEmail(email: string): UserRecord | undefined {
    return this.db
      .prepare(`SELECT ${columns}, password_hash AS passwordHash FROM users WHERE email = ?`)
      .get(email) as unknown as UserRecord | undefined;
  }
  findById(id: string): UserRecord | undefined {
    return this.db
      .prepare(`SELECT ${columns}, password_hash AS passwordHash FROM users WHERE id = ?`)
      .get(id) as unknown as UserRecord | undefined;
  }
  create(name: string, email: string, passwordHash: string, id: string = randomUUID()): User {
    this.db
      .prepare(
        'INSERT INTO users(id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(id, name, email, passwordHash, new Date().toISOString());
    return publicUser(this.findById(id)!);
  }
  update(id: string, profile: ProfileInput): User {
    this.db
      .prepare('UPDATE users SET name = ?, phone = ?, date_of_birth = ? WHERE id = ?')
      .run(profile.name, profile.phone, profile.dateOfBirth, id);
    return publicUser(this.findById(id)!);
  }
  changePassword(id: string, passwordHash: string): void {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, id);
      this.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(id);
      this.db.exec('COMMIT');
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }
  createSession(tokenHash: string, userId: string, expiresAt: number): void {
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now());
    this.db
      .prepare('INSERT INTO sessions(token_hash, user_id, expires_at) VALUES (?, ?, ?)')
      .run(tokenHash, userId, expiresAt);
  }
  sessionUser(tokenHash: string): User | undefined {
    const session = this.db
      .prepare('SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?')
      .get(tokenHash, Date.now()) as { user_id: string } | undefined;
    const record = session && this.findById(session.user_id);
    return record ? publicUser(record) : undefined;
  }
  deleteSession(tokenHash: string): void {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }
}
