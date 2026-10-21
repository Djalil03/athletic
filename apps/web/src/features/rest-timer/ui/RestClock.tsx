import { Timer } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

/** m:ss of whole seconds. */
export const formatRest = (seconds: number) => {
  const s = Math.max(0, Math.floor(seconds));
  return `${String(Math.floor(s / 60))}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * "отдых 1:42" under the last ticked set (SPEC notebook T4): counts up from `since`, a second at a
 * time; no sound, no countdown. Not announced every second — the time is there when looked at.
 */
export function RestClock({ since }: { since: number }) {
  const { t } = useTranslation();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <span role="timer" aria-live="off" className="caption flex items-center gap-1.5 text-ink-muted">
      <Timer size={14} strokeWidth={2.2} aria-hidden />
      <span className="tabular-nums">
        {t('notebook.rest', { time: formatRest((now - since) / 1000) })}
      </span>
    </span>
  );
}
