import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { getGetWaterQueryKey, putWater, useGetWater, type WaterDto } from '@/shared/api';
import { toast } from '@/shared/ui';

/** Quick taps add up to one request (task 052): the last value, this long after the last tap. */
export const WATER_DEBOUNCE_MS = 400;

/**
 * The day's water (SPEC app-v2 N8): one cache entry for «Сегодня» and «Питание». A tap shows at
 * once; the PUT goes out after a pause with the last value, so five taps are one request.
 */
export function useWater(date: string, failed: string) {
  const qc = useQueryClient();
  const water = useGetWater(date);
  const timer = useRef<number | null>(null);
  const pending = useRef<number | null>(null);
  const key = getGetWaterQueryKey(date);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const set = (glasses: number) => {
    qc.setQueryData<WaterDto>(key, (old) => old && { ...old, glasses });
    pending.current = glasses;
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      void putWater(date, { glasses })
        .then((saved) => {
          // A newer tap is on its way: it will be the answer.
          if (pending.current === saved.glasses) qc.setQueryData(key, saved);
        })
        .catch(() => {
          toast(failed, 'error');
          void qc.invalidateQueries({ queryKey: key });
        });
    }, WATER_DEBOUNCE_MS);
  };

  return { water, set };
}
