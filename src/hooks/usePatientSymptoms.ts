import { useCallback, useEffect, useRef, useState } from 'react';
import type { SymptomLog, TrendDay } from '../../shared/symptoms';
import { api } from '../lib/api';

/** Owns server state and prevents cancelled or stale requests from replacing newer data. */
export function usePatientSymptoms(patientId: string) {
  const [logs, setLogs] = useState<SymptomLog[]>([]);
  const [trends, setTrends] = useState<TrendDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  const refreshId = useRef(0);

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      const id = ++refreshId.current;
      setLoading(true);
      try {
        const [entries, daily] = await Promise.all([
          api.logs(patientId, signal),
          api.trends(patientId, signal),
        ]);
        if (mounted.current && !signal?.aborted && id === refreshId.current) {
          setLogs(entries.data);
          setTrends(daily.data);
          setError('');
          setLoaded(true);
        }
      } catch (failure) {
        if (mounted.current && !signal?.aborted && id === refreshId.current) {
          setError(
            failure instanceof Error
              ? failure.message
              : 'We couldn’t load your symptoms. Please try again.',
          );
        }
      } finally {
        if (mounted.current && !signal?.aborted && id === refreshId.current) setLoading(false);
      }
    },
    [patientId],
  );

  useEffect(() => {
    mounted.current = true;
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => {
      mounted.current = false;
      controller.abort();
    };
  }, [refresh]);

  // A successful POST is authoritative, even if the following read request fails.
  const acceptSaved = useCallback(
    (log: SymptomLog) => {
      setLogs((previous) =>
        [...previous.filter((entry) => entry.id !== log.id), log].sort(
          (a, b) => a.timestamp.localeCompare(b.timestamp) || a.id.localeCompare(b.id),
        ),
      );
      void refresh();
    },
    [refresh],
  );

  return { logs, trends, loading, loaded, error, refresh, acceptSaved };
}
