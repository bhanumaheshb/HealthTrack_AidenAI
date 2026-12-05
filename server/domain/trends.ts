import type { SymptomLog, TrendDay } from '../../shared/symptoms.js';

export function dateInZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)!.value;
  return `${value('year')}-${value('month')}-${value('day')}`;
}

/** Thirty calendar days in the requested timezone; missing days remain null, never zero. */
export function buildTrends(logs: SymptomLog[], timeZone: string, now = new Date()): TrendDay[] {
  const today = dateInZone(now, timeZone);
  const totals = new Map<string, { total: number; count: number }>();
  for (const log of logs) {
    const key = dateInZone(new Date(log.timestamp), timeZone);
    const bucket = totals.get(key) ?? { total: 0, count: 0 };
    bucket.total += log.severity;
    bucket.count++;
    totals.set(key, bucket);
  }
  return Array.from({ length: 30 }, (_, index) => {
    const date = new Date(`${today}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() - (29 - index));
    const key = date.toISOString().slice(0, 10);
    const bucket = totals.get(key);
    return {
      date: key,
      averageSeverity: bucket ? Number((bucket.total / bucket.count).toFixed(2)) : null,
      count: bucket?.count ?? 0,
    };
  });
}
