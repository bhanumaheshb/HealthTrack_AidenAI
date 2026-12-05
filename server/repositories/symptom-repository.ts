import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { openDatabase } from '../database.js';
import type { SymptomLog, ValidatedSymptom } from '../../shared/symptoms.js';

/** The repository owns SQL. All timestamps are normalized UTC ISO strings. */
export class SymptomRepository {
  private readonly db: DatabaseSync;

  private readonly ownsDatabase: boolean;

  constructor(source: string | DatabaseSync) {
    this.ownsDatabase = typeof source === 'string';
    this.db = typeof source === 'string' ? openDatabase(source) : source;
  }

  create(input: ValidatedSymptom): SymptomLog {
    const log: SymptomLog = {
      ...input,
      id: randomUUID(),
      timestamp: new Date(input.timestamp ?? Date.now()).toISOString(),
    };
    this.db
      .prepare(
        `INSERT INTO symptom_logs (id, patient_id, symptom, description, severity, timestamp)
      VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(log.id, log.patientId, log.symptom, log.description, log.severity, log.timestamp);
    return log;
  }

  list(patientId: string): SymptomLog[] {
    return this.db
      .prepare(
        `SELECT id, patient_id AS patientId, symptom, description, severity, timestamp
      FROM symptom_logs WHERE patient_id = ? ORDER BY timestamp ASC, id ASC`,
      )
      .all(patientId) as unknown as SymptomLog[];
  }

  close(): void {
    if (this.ownsDatabase) this.db.close();
  }
}
