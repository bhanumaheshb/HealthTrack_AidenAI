import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { symptomLogsToCsv } from '../src/lib/csv.js';
import type { SymptomLog } from '../shared/symptoms.js';

const entry: SymptomLog = {
  id: '1',
  patientId: 'p1',
  symptom: 'Headache',
  description: 'Ordinary note',
  severity: 4,
  timestamp: '2026-12-05T12:00:00.000Z',
};
describe('CSV export', () => {
  it('produces a header even for an empty history', () => {
    assert.match(symptomLogsToCsv([]), /^\uFEFF"Patient ID","Symptom","Description"/);
    assert.equal(symptomLogsToCsv([]).split('\r\n').length, 1);
  });
  it('quotes commas, double quotes, and multiline notes', () => {
    const csv = symptomLogsToCsv([
      { ...entry, description: 'Pressure, then "throbbing"\nAfter lunch' },
    ]);
    assert(csv.includes('"Pressure, then ""throbbing""\nAfter lunch"'));
    assert(csv.includes('"4","2026-12-05T12:00:00.000Z"'));
  });
  it('neutralizes formula prefixes, including leading whitespace', () => {
    for (const description of ['=1+1', '+1+1', '-1+1', '@SUM(A1)', '  =1+1', '\t=1+1', '\r+1+1']) {
      const csv = symptomLogsToCsv([{ ...entry, description }]);
      assert(csv.includes(`"'${description}"`));
    }
  });
});
