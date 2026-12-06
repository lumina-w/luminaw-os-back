import { useEffect, useState } from 'react';
import { apiRequest } from '../../lib/api';

/** Loads a profile endpoint again whenever `revision` changes; `failed` stays false while loading. */
export function useProfileData<T>(path: string, revision: number) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const request = new AbortController();
    apiRequest<T>(path, { signal: request.signal })
      .then((next) => {
        if (request.signal.aborted) return;
        setData(next);
        setFailed(false);
      })
      .catch(() => {
        if (!request.signal.aborted) setFailed(true);
      });
    return () => request.abort();
  }, [path, revision]);

  return { data, failed };
}

/** Dates in the person's own time zone, when they saved one. */
export function dateFormatter(locale: string, timeZone?: string) {
  const options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };
  try {
    return new Intl.DateTimeFormat(locale, timeZone ? { ...options, timeZone } : options);
  } catch {
    return new Intl.DateTimeFormat(locale, options);
  }
}
