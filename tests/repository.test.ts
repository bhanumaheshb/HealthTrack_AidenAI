import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';
import { SymptomRepository } from '../server/repositories/symptom-repository.js';

describe('SQLite persistence', () => {
  it('retrieves all five records after closing and reopening the database', () => {
    const directory = mkdtempSync(join(tmpdir(), 'healthtrack-'));
    const filename = join(directory, 'test.sqlite');
    let repository = new SymptomRepository(filename);
    try {
      for (let day = 1; day <= 5; day++)
        repository.create({
          patientId: 'p1',
          symptom: 'Fatigue',
          description: `Day ${day}`,
          severity: day,
          timestamp: `2026-01-0${day}T10:00:00Z`,
        });
      const saved = repository.list('p1');
      repository.close();
      repository = new SymptomRepository(filename);
      assert.deepEqual(repository.list('p1'), saved);
      assert.equal(saved.length, 5);
    } finally {
      repository.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
  it('enforces severity and description constraints at the database boundary', () => {
    const directory = mkdtempSync(join(tmpdir(), 'healthtrack-'));
    const filename = join(directory, 'test.sqlite');
    const repository = new SymptomRepository(filename);
    const db = new DatabaseSync(filename);
    try {
      const statement = db.prepare('INSERT INTO symptom_logs VALUES (?, ?, ?, ?, ?, ?)');
      assert.throws(
        () => statement.run('id1', 'p1', 'Other', 'valid', 11, '2026-01-01T00:00:00Z'),
        /CHECK/,
      );
      assert.throws(
        () => statement.run('id2', 'p1', 'Other', '', 5, '2026-01-01T00:00:00Z'),
        /CHECK/,
      );
      assert.throws(() =>
        statement.run('id3', 'p1', 'Other', 'valid', 4.5, '2026-01-01T00:00:00Z'),
      );
      assert.equal(repository.list('p1').length, 0);
    } finally {
      db.close();
      repository.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});

describe('account storage and schema upgrades', () => {
  it('preserves old symptom records while upgrading the pre-account schema', async () => {
    const { openDatabase } = await import('../server/database.js');
    const directory = mkdtempSync(join(tmpdir(), 'healthtrack-migration-'));
    const filename = join(directory, 'legacy.sqlite');
    let db = openDatabase(filename);
    try {
      new SymptomRepository(db).create({
        patientId: 'original-patient',
        symptom: 'Other',
        description: 'Existing record.',
        severity: 5,
        timestamp: '2026-01-01T12:00:00Z',
      });
      db.exec('DROP TABLE sessions; DROP TABLE users; PRAGMA user_version = 1;');
      db.close();
      db = openDatabase(filename);
      assert.equal(
        new SymptomRepository(db).list('original-patient')[0].description,
        'Existing record.',
      );
      assert.equal(
        (db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version,
        2,
      );
      assert(
        db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'users'").get(),
      );
    } finally {
      db.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
  it('retains user profiles and valid sessions after restarting the database connection', async () => {
    const { openDatabase } = await import('../server/database.js');
    const { AuthRepository } = await import('../server/repositories/auth-repository.js');
    const { tokenHash } = await import('../server/security/sessions.js');
    const { hashPassword } = await import('../server/security/passwords.js');
    const directory = mkdtempSync(join(tmpdir(), 'healthtrack-session-'));
    const filename = join(directory, 'sessions.sqlite');
    let db = openDatabase(filename);
    try {
      const accounts = new AuthRepository(db);
      const user = accounts.create(
        'Ravi Kiran',
        'ravi@example.test',
        await hashPassword('a-unique-fictional-password'),
      );
      accounts.createSession(tokenHash('b'.repeat(64)), user.id, Date.now() + 60000);
      db.close();
      db = openDatabase(filename);
      assert.deepEqual(new AuthRepository(db).sessionUser(tokenHash('b'.repeat(64))), user);
    } finally {
      db.close();
      rmSync(directory, { recursive: true, force: true });
    }
  });
});
