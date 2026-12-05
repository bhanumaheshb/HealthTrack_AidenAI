import type { SymptomLog } from '../../shared/symptoms';

/** RFC 4180 quoting plus formula neutralization for opening patient notes in spreadsheets. */
export function symptomLogsToCsv(logs: SymptomLog[]): string {
  const cell = (value: string | number) => {
    const text = String(value);
    const safe = /^[\s]*[=+@-]|^[\t\r\n]/.test(text) ? `'${text}` : text;
    return `"${safe.replaceAll('"', '""')}"`;
  };
  const rows = [
    ['Patient ID', 'Symptom', 'Description', 'Severity (1–10)', 'Timestamp (UTC)'],
    ...logs.map((log) => [
      log.patientId,
      log.symptom,
      log.description,
      log.severity,
      log.timestamp,
    ]),
  ];
  return '\uFEFF' + rows.map((row) => row.map(cell).join(',')).join('\r\n');
}
