import { useEffect, useState } from 'react';
import type { StatusTone } from '@lumina-w/w-ui';
import { ApiError, apiRequest } from '@/lib/api';
import type { ObjectiveStatus, Product, RunStatus, TaskStatus, WorkCatalog } from '@/types/api';

export const TASK_TONES: Record<TaskStatus, StatusTone> = {
  todo: 'neutral',
  in_progress: 'info',
  blocked: 'warning',
  queued: 'neutral',
  running: 'info',
  done: 'success',
  failed: 'danger',
  cancelled: 'neutral',
};

export const OBJECTIVE_TONES: Record<ObjectiveStatus, StatusTone> = {
  draft: 'neutral',
  proposed: 'warning',
  approved: 'info',
  running: 'info',
  done: 'success',
  cancelled: 'neutral',
};

export const RUN_TONES: Record<RunStatus, StatusTone> = {
  queued: 'neutral',
  running: 'info',
  succeeded: 'success',
  failed: 'danger',
  cancelled: 'neutral',
};

/** The first message of a 400 or 409 answer, or the fallback. */
export function apiMessage(err: unknown, fallback: string): string {
  if (!(err instanceof ApiError) || !err.payload || typeof err.payload !== 'object')
    return fallback;
  const payload = err.payload as Record<string, unknown>;
  if (typeof payload.detail === 'string') return payload.detail;
  const first = Object.values(payload).flat()[0];
  return typeof first === 'string' ? first : fallback;
}

/** The form catalog and the products in scope, loaded once per page. */
export function useWorkOptions() {
  const [catalog, setCatalog] = useState<WorkCatalog | null>(null);
  const [products, setProducts] = useState<Product[]>([]);

  useEffect(() => {
    const request = new AbortController();
    const options = { signal: request.signal };
    Promise.all([
      apiRequest<WorkCatalog>('/api/v1/work/catalog/', options),
      apiRequest<Product[]>('/api/v1/products/', options).catch(() => [] as Product[]),
    ])
      .then(([data, list]) => {
        if (request.signal.aborted) return;
        setCatalog(data);
        setProducts(list);
      })
      .catch(() => undefined);
    return () => request.abort();
  }, []);

  return { catalog, products };
}
