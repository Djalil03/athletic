import { Timer } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib';
import { Button } from '@/shared/ui';
import { formatRest } from './RestClock';

/** Where the device can: a short double buzz at the target. Some browsers throw or have none. */
const buzz = () => {
  try {
    navigator.vibrate?.([30, 60, 30]);
  } catch {
    /* no vibration here: the colour says it */
  }
};

/**
 * The rest over the action button (SPEC app-v2 W7): «отдых 1:33 / 2:00», the bar filling to the
 * target, then the ready colour and a buzz. «дальше …» when the next set is another exercise's.
 * «Скрыть» takes the bar away; the rest is still kept with the next set.
 */
export function RestBar({
  since,
  target,
  next = null,
  onHide,
}: {
  since: number;
  /** Seconds. */
  target: number;
  /** The exercise the next set belongs to, when it is another one. */
  next?: string | null;
  onHide: () => void;
}) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  const elapsed = Math.max(0, (now - since) / 1000);
  const ready = elapsed >= target;
  const buzzed = useRef(false);
  useEffect(() => {
    if (ready && !buzzed.current) {
      buzzed.current = true;
      buzz();
    }
  }, [ready]);

  return (
    <div className="relative flex h-11 items-center gap-2 overflow-hidden rounded-lg bg-surface-sunken pr-1 pl-3">
      <span
        aria-hidden
        className={cn(
          'absolute inset-y-0 left-0 motion-safe:transition-[width] motion-safe:duration-1000 motion-safe:ease-linear',
          // Dark: a neutral fill — the accent's soft tint reads as an error there (task 058).
          ready ? 'bg-ready-good/35' : 'bg-accent-soft dark:bg-line',
        )}
        style={{ width: `${String(Math.min(100, (elapsed / Math.max(1, target)) * 100))}%` }}
      />
      <Timer
        size={16}
        strokeWidth={2.2}
        aria-hidden
        className={cn('relative shrink-0', ready ? 'text-success' : 'text-ink-muted')}
      />
      <span
        role="timer"
        aria-live="off"
        className="body-sm relative min-w-0 flex-1 truncate text-ink tabular-nums"
      >
        {t('rest.line', { time: formatRest(elapsed), target: formatRest(target) })}
        {next && <span className="text-ink-muted"> · {t('rest.next', { name: next })}</span>}
      </span>
      {/* Ink, not muted: it stays readable over the green of a rest that is over (task 058). */}
      <Button variant="ghost" className="relative px-3 text-ink" onClick={onHide}>
        {t('rest.hide')}
      </Button>
    </div>
  );
}
