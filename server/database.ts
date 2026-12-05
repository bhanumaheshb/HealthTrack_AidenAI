import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

/** Forward-only, transactional schema upgrades preserve existing symptom history. */
export function openDatabase(filename: string): DatabaseSync {
  if (filename !== ':memory:') mkdirSync(dirname(filename), { recursive: true });
  const db = new DatabaseSync(filename);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  const { user_version: version } = db.prepare('PRAGMA user_version').get() as {
    user_version: number;
  };
  if (version > 2) {
    db.close();
    throw new Error('The database schema is newer than this application.');
  }
  try {
    db.exec('BEGIN IMMEDIATE');
    if (version < 1)
      db.exec(`
      CREATE TABLE symptom_logs (
        id TEXT PRIMARY KEY,
        patient_id TEXT NOT NULL CHECK(length(trim(patient_id)) BETWEEN 1 AND 80),
        symptom TEXT NOT NULL CHECK(symptom IN ('Headache','Fatigue','Nausea','Body pain','Dizziness','Other')),
        description TEXT NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 1000),
        severity INTEGER NOT NULL CHECK(typeof(severity) = 'integer' AND severity BETWEEN 1 AND 10),
        timestamp TEXT NOT NULL CHECK(julianday(timestamp) IS NOT NULL)
      ) STRICT;
      CREATE INDEX idx_symptoms_patient_timestamp ON symptom_logs(patient_id, timestamp, id);
    `);
    if (version < 2)
      db.exec(`
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 2 AND 80),
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL,
        phone TEXT NOT NULL DEFAULT '',
        date_of_birth TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL
      ) STRICT;
      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
      ) STRICT;
      CREATE INDEX idx_sessions_expiry ON sessions(expires_at);
      CREATE INDEX idx_sessions_user ON sessions(user_id);
    `);
    db.exec('PRAGMA user_version = 2; COMMIT;');
    return db;
  } catch (error) {
    db.exec('ROLLBACK');
    db.close();
    throw error;
  }
}
