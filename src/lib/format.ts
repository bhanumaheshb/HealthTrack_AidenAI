import { symptomLogsToCsv } from './csv';
import type { SymptomLog } from '../../shared/symptoms';

export const formatDate = (value: string, options?: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(
    'en-US',
    options ?? { month: 'short', day: 'numeric', year: 'numeric' },
  ).format(new Date(value));
export const formatTime = (value: string) =>
  new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(value));
export const severityLabel = (value: number) =>
  value <= 3 ? 'Mild' : value <= 6 ? 'Moderate' : 'Severe';
export const severityClass = (value: number) =>
  value <= 3 ? 'mild' : value <= 6 ? 'moderate' : 'severe';
export const average = (logs: SymptomLog[]) =>
  logs.length ? logs.reduce((sum, log) => sum + log.severity, 0) / logs.length : null;
export const localDateKey = (timestamp: string) => {
  const date = new Date(timestamp);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
export function lastDays(logs: SymptomLog[], days: number, offset = 0) {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  end.setDate(end.getDate() - offset);
  const start = new Date(end);
  start.setDate(start.getDate() - days + 1);
  start.setHours(0, 0, 0, 0);
  return logs.filter((log) => new Date(log.timestamp) >= start && new Date(log.timestamp) <= end);
}
export function downloadCsv(logs: SymptomLog[]) {
  const url = URL.createObjectURL(
    new Blob([symptomLogsToCsv(logs)], {
      type: 'text/csv;charset=utf-8;',
    }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = `healthtrack-symptoms-${localDateKey(new Date().toISOString())}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
