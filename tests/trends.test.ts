import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildTrends, dateInZone } from '../server/domain/trends.js';
import type { SymptomLog } from '../shared/symptoms.js';

const log = (timestamp: string, severity: number): SymptomLog => ({
  id: timestamp,
  patientId: 'p1',
  symptom: 'Fatigue',
  description: 'Tired.',
  timestamp,
  severity,
});
describe('daily severity aggregation', () => {
  it('averages all entries on a day and excludes records outside the 30-day window', () => {
    const days = buildTrends(
      [
        log('2026-11-05T10:00:00Z', 10),
        log('2026-12-05T10:00:00Z', 2),
        log('2026-12-05T11:00:00Z', 5),
        log('2026-12-06T10:00:00Z', 9),
      ],
      'UTC',
      new Date('2026-12-05T12:00:00Z'),
    );
    assert.equal(days.length, 30);
    assert.equal(days[0].date, '2026-11-06');
    assert.deepEqual(days.at(-1), { date: '2026-12-05', averageSeverity: 3.5, count: 2 });
    assert.equal(days.filter((day) => day.count > 0).length, 1);
    assert.equal(days[0].averageSeverity, null);
  });
  it('groups UTC timestamps by the patient’s local calendar day', () => {
    const days = buildTrends(
      [log('2026-12-04T20:00:00Z', 6), log('2026-12-05T03:00:00Z', 2)],
      'Asia/Kolkata',
      new Date('2026-12-05T12:00:00Z'),
    );
    assert.deepEqual(days.at(-1), { date: '2026-12-05', averageSeverity: 4, count: 2 });
  });
  it('keeps thirty calendar days across a daylight saving transition', () => {
    const days = buildTrends([], 'America/New_York', new Date('2026-03-20T01:00:00Z'));
    assert.equal(days[0].date, '2026-02-18');
    assert.equal(days.at(-1)?.date, '2026-03-19');
    assert.equal(new Set(days.map((day) => day.date)).size, 30);
  });
  it('uses the correct local date on either side of UTC midnight', () => {
    const instant = new Date('2026-12-05T01:00:00Z');
    assert.equal(dateInZone(instant, 'America/Los_Angeles'), '2026-12-04');
    assert.equal(dateInZone(instant, 'Asia/Kolkata'), '2026-12-05');
  });
});
