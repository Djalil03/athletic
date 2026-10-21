import { tokens } from '@athletic/tokens';
import { animate, useReducedMotion } from 'motion/react';
import { useEffect, useId, useState } from 'react';
import { currentLocale } from '@/shared/i18n';
import { cn, formatKg } from '@/shared/lib';

interface Props {
  value: number;
  /** The 1RM before the session; the arc and the number travel from it. */
  previous?: number;
  /** Value at a full ring (defaults to the larger of the two × 1.25). */
  scaleMax?: number;
  unit: string;
  /** "1ПМ, турник". */
  label: string;
  animate?: boolean;
  className?: string;
}

const R = 92;
const C = 2 * Math.PI * R;
/** The ring is three quarters of a circle, open at the bottom. */
const ARC = 0.75;
const DURATION = parseFloat(tokens.duration.slow) / 1000;

const round1 = (v: number) => Math.round(v * 10) / 10;

/** The 1RM as a heat ring that sweeps from the old value to the new one and counts up. */
export function OneRepMaxGauge({
  value,
  previous,
  scaleMax,
  unit,
  label,
  animate: animated = true,
  className,
}: Props) {
  const gid = useId().replace(/:/g, '');
  const reduced = useReducedMotion();
  const still = !animated || reduced === true;
  const [progress, setProgress] = useState(0);
  // 0 → 1 on mount and whenever the values change; still (reduced motion) shows the end state.
  useEffect(() => {
    if (still) return;
    const controls = animate(0, 1, {
      duration: DURATION,
      ease: [0.33, 1, 0.68, 1],
      onUpdate: setProgress,
    });
    return () => controls.stop();
  }, [value, previous, still]);
  const t = still ? 1 : progress;

  const locale = currentLocale();
  const max = scaleMax ?? Math.max(value, previous ?? 0) * 1.25;
  const target = Math.min(1, value / max);
  const from = previous !== undefined ? Math.min(1, previous / max) : 0;
  const shown = (previous ?? 0) + (value - (previous ?? 0)) * t;
  const frac = from + (target - from) * t;
  const delta = previous !== undefined ? round1(value - previous) : 0;

  return (
    <div
      role="img"
      aria-label={`${label}: ${formatKg(round1(value), locale)} ${unit}`}
      className={cn('relative size-60', className)}
    >
      <svg viewBox="0 0 240 240" width="240" height="240" aria-hidden className="block">
        <defs>
          <linearGradient id={`${gid}-heat`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" style={{ stopColor: 'var(--phase-accumulation)' }} />
            <stop offset="55%" style={{ stopColor: 'var(--accent)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--phase-realization)' }} />
          </linearGradient>
        </defs>
        <g transform="rotate(135 120 120)" fill="none" strokeWidth={16} strokeLinecap="round">
          <circle
            cx="120"
            cy="120"
            r={R}
            className="stroke-surface-sunken"
            strokeDasharray={`${C * ARC} ${C}`}
          />
          {previous !== undefined && (
            <circle
              cx="120"
              cy="120"
              r={R}
              className="stroke-line-strong opacity-50"
              strokeDasharray={`${C * ARC * from} ${C}`}
            />
          )}
          <circle
            cx="120"
            cy="120"
            r={R}
            stroke={`url(#${gid}-heat)`}
            strokeDasharray={`${C * ARC * frac} ${C}`}
            className="[filter:drop-shadow(0_0_10px_var(--accent))]"
          />
        </g>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5 text-center">
        <span className="caption max-w-36 text-ink-muted">{label}</span>
        <span className="numeral-lg tabular-nums">{formatKg(round1(shown), locale)}</span>
        <span className="text-sm font-semibold text-ink-muted">{unit}</span>
        {delta !== 0 && (
          <span
            className={cn(
              'mt-1 rounded-pill px-2.5 py-0.5 text-[13px] font-bold',
              delta > 0 ? 'bg-accent-soft text-accent-ink' : 'bg-danger-soft text-danger',
            )}
          >
            {delta > 0 ? '+' : '−'}
            {formatKg(Math.abs(delta), locale)} {unit}
          </span>
        )}
      </div>
    </div>
  );
}
