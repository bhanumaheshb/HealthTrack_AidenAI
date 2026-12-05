import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { Server } from 'node:http';
import { openDatabase } from '../server/database.js';
import { AuthRepository } from '../server/repositories/auth-repository.js';
import type { DatabaseSync } from 'node:sqlite';
import { createApp } from '../server/app.js';
import { SymptomRepository } from '../server/repositories/symptom-repository.js';
import type { SymptomLog } from '../shared/symptoms.js';

let db: DatabaseSync;
let repository: SymptomRepository;
let cookie = '';
const cookies = new Map<string, string>();
let server: Server;
let base: string;
const entry = {
  patientId: 'patient-001',
  symptom: 'Headache',
  description: 'Mild pressure around my temples.',
  severity: 4,
};
async function post(body: unknown) {
  return fetch(`${base}/api/symptoms`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookies.get((body as { patientId?: string })?.patientId ?? '') ?? cookie,
    },
    body: JSON.stringify(body),
  });
}
before(async () => {
  db = openDatabase(':memory:');
  repository = new SymptomRepository(db);
  server = createApp(repository, new AuthRepository(db)).listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address();
  assert(address && typeof address !== 'string');
  base = `http://127.0.0.1:${address.port}`;
  const account = await registerPatient('main@example.test');
  entry.patientId = account.id;
  cookie = cookies.get(account.id)!;
});
after(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  db.close();
});

async function registerPatient(email: string) {
  const response = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Test Patient',
      email,
      password: 'test-password-for-healthtrack',
    }),
  });
  assert.equal(response.status, 201);
  const { user } = await response.json();
  cookies.set(user.id, response.headers.get('set-cookie')!.split(';')[0]);
  return user;
}
function get(path: string, patientId = entry.patientId) {
  return fetch(`${base}${path}`, { headers: { Cookie: cookies.get(patientId) ?? cookie } });
}

describe('symptom submission', () => {
  it('persists a valid entry and returns a success message with normalized text', async () => {
    const response = await post({ ...entry, description: '  A brief headache.  ' });
    assert.equal(response.status, 201);
    const body = await response.json();
    assert.equal(body.message, 'Your symptom has been logged.');
    assert.equal(body.data.description, 'A brief headache.');
    assert.equal(body.data.patientId, entry.patientId);
    assert.equal(body.data.severity, 4);
    assert.match(body.data.timestamp, /^\d{4}-\d{2}-\d{2}T/);
    assert(body.data.id);
    assert.equal(response.headers.get('cache-control'), 'no-store');
  });
  for (const [label, fields, field] of [
    ['empty description', { description: '' }, 'description'],
    ['whitespace description', { description: ' \n\t ' }, 'description'],
    ['oversized description', { description: 'x'.repeat(1001) }, 'description'],
    ['severity below range', { severity: 0 }, 'severity'],
    ['severity above range', { severity: 11 }, 'severity'],
    ['fractional severity', { severity: 4.5 }, 'severity'],
    ['string severity', { severity: '4' }, 'severity'],
    ['null severity', { severity: null }, 'severity'],
    ['invalid timestamp', { timestamp: 'not-a-date' }, 'timestamp'],
    ['nonexistent date', { timestamp: '2026-02-30T10:00:00Z' }, 'timestamp'],
    [
      'future timestamp',
      { timestamp: new Date(Date.now() + 86_400_000).toISOString() },
      'timestamp',
    ],
    ['timestamp without timezone', { timestamp: '2026-01-01T10:00:00' }, 'timestamp'],
    ['invalid patient ID', { patientId: '../another-patient' }, 'patientId'],
    ['unsupported symptom', { symptom: 'Unknown' }, 'symptom'],
  ] as const) {
    it(`rejects ${label} with a field error`, async () => {
      const before = repository.list(entry.patientId).length;
      const response = await post({ ...entry, ...fields });
      assert.equal(response.status, 400);
      const body = await response.json();
      assert.equal(body.error.code, 'VALIDATION_ERROR');
      assert(body.error.fields[field]);
      assert.equal(repository.list(entry.patientId).length, before);
    });
  }
  it('requires the mandatory fields', async () => {
    const response = await post({});
    const body = await response.json();
    assert.equal(response.status, 400);
    for (const field of ['patientId', 'description', 'severity']) assert(body.error.fields[field]);
  });
  it('accepts both severity boundaries', async () => {
    for (const severity of [1, 10]) assert.equal((await post({ ...entry, severity })).status, 201);
  });
  it('defaults an omitted category to Other', async () => {
    const { symptom: _symptom, ...withoutCategory } = entry;
    const response = await post(withoutCategory);
    assert.equal(response.status, 201);
    assert.equal((await response.json()).data.symptom, 'Other');
  });
  it('normalizes an offset timestamp to UTC', async () => {
    const response = await post({ ...entry, timestamp: '2025-01-02T10:30:00+05:30' });
    assert.equal((await response.json()).data.timestamp, '2025-01-02T05:00:00.000Z');
  });
  it('returns useful errors for malformed JSON and oversized payloads', async () => {
    const malformed = await fetch(`${base}/api/symptoms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: '{oops',
    });
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).error.code, 'INVALID_JSON');
    const oversized = await post({ ...entry, description: 'x'.repeat(20_000) });
    assert.equal(oversized.status, 413);
  });
  it('rejects browser cross-site submissions', async () => {
    const response = await fetch(`${base}/api/symptoms`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Sec-Fetch-Site': 'cross-site' },
      body: JSON.stringify(entry),
    });
    assert.equal(response.status, 403);
  });
});

describe('unexpected server failures', () => {
  it('returns a structured failure without leaking internal exception details', async () => {
    const original = repository.create;
    repository.create = () => {
      throw new Error('internal-private-database-path');
    };
    try {
      const response = await post(entry);
      assert.equal(response.status, 500);
      const body = await response.json();
      assert.equal(body.error.code, 'INTERNAL_ERROR');
      assert.equal(body.error.message, 'We could not save or load your data. Please try again.');
      assert(!JSON.stringify(body).includes('internal-private-database-path'));
    } finally {
      repository.create = original;
    }
  });
});

describe('patient history and trends', () => {
  it('stores at least five unique timestamps and returns them ascending regardless of insertion order', async () => {
    const patient = await registerPatient('chronology@example.test');
    const times = [
      '2025-01-05T10:00:00Z',
      '2025-01-02T10:00:00Z',
      '2025-01-04T10:00:00Z',
      '2025-01-01T10:00:00Z',
      '2025-01-03T10:00:00Z',
    ];
    for (const timestamp of times)
      assert.equal((await post({ ...entry, patientId: patient.id, timestamp })).status, 201);
    const response = await get(`/api/patients/${patient.id}/symptoms`, patient.id);
    const logs: SymptomLog[] = (await response.json()).data;
    assert.equal(logs.length, 5);
    assert.equal(new Set(logs.map((log) => log.timestamp)).size, 5);
    assert.deepEqual(
      logs.map((log) => log.timestamp),
      times.map((time) => new Date(time).toISOString()).sort(),
    );
    assert(logs.every((log) => log.patientId === patient.id));
  });
  it('returns an empty collection for a patient without entries', async () => {
    const patient = await registerPatient('empty@example.test');
    const response = await get(`/api/patients/${patient.id}/symptoms`, patient.id);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, []);
  });
  it('does not mix different patients’ records or interpolate SQL', async () => {
    const patient = await registerPatient('private@example.test');
    await post({ ...entry, patientId: patient.id, description: 'Patient specific entry.' });
    const response = await get(`/api/patients/${patient.id}/symptoms`, patient.id);
    const logs: SymptomLog[] = (await response.json()).data;
    assert.equal(logs.length, 1);
    assert.equal(logs[0].description, 'Patient specific entry.');
    const invalid = await get(`/api/patients/${encodeURIComponent("' OR 1=1 --")}/symptoms`);
    assert.equal(invalid.status, 400);
  });
  it('returns thirty days of trends with null values for missing days', async () => {
    const patient = await registerPatient('empty-trends@example.test');
    const response = await get(
      `/api/patients/${patient.id}/trends?timeZone=Asia%2FKolkata`,
      patient.id,
    );
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.data.length, 30);
    assert(
      body.data.every(
        (day: { averageSeverity: number | null; count: number }) =>
          day.averageSeverity === null && day.count === 0,
      ),
    );
    assert.equal(body.timeZone, 'Asia/Kolkata');
  });
  it('rejects invalid timezones', async () => {
    const response = await get(`/api/patients/${entry.patientId}/trends?timeZone=not-a-timezone`);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'INVALID_TIME_ZONE');
  });
  it('returns a structured API 404', async () => {
    const response = await fetch(`${base}/api/unknown`);
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error.code, 'NOT_FOUND');
  });
});
