import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { getGetWaterQueryKey, putWater, useGetWater, type WaterDto } from '@/shared/api';
import { toast } from '@/shared/ui';

/** Quick taps add up to one request (task 052): the last value, this long after the last tap. */
export const WATER_DEBOUNCE_MS = 400;

/**
 * The day's water (SPEC app-v2 N8): one cache entry for «Сегодня» and «Питание». A tap shows at
 * once; the PUT goes out after a pause with the last value, so five taps are one request. Leaving
 * the screen, the page or the phone going dark sends it at once (task 058): nothing is lost.
 */
export function useWater(date: string, failed: string) {
  const qc = useQueryClient();
  const water = useGetWater(date);
  const timer = useRef<number | null>(null);
  const pending = useRef<number | null>(null);
  const mounted = useRef(true);
  const flushRef = useRef<() => void>(() => undefined);
  const key = getGetWaterQueryKey(date);

  const send = (glasses: number, init?: RequestInit) =>
    putWater(date, { glasses }, init)
      .then((saved) => {
        // A newer tap is on its way: it will be the answer.
        if (pending.current === saved.glasses) qc.setQueryData(key, saved);
      })
      .catch(() => {
        // The card gone, no word about it; the day is read again either way.
        if (mounted.current) toast(failed, 'error');
        void qc.invalidateQueries({ queryKey: key });
      });

  /** The tap waiting for its pause goes now; keepalive lets it outlive a closing page. */
  const flush = () => {
    if (timer.current === null || pending.current === null) return;
    window.clearTimeout(timer.current);
    timer.current = null;
    void send(pending.current, { keepalive: true });
  };
  useEffect(() => {
    flushRef.current = flush;
  });

  useEffect(() => {
    // Again after a StrictMode remount.
    mounted.current = true;
    const onHide = () => flushRef.current();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flushRef.current();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
      mounted.current = false;
      flushRef.current();
    };
  }, []);

  const set = (glasses: number) => {
    qc.setQueryData<WaterDto>(key, (old) => old && { ...old, glasses });
    pending.current = glasses;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void send(glasses);
    }, WATER_DEBOUNCE_MS);
  };

  return { water, set };
}
