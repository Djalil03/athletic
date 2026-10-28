import type { CycleWeekDto } from '@/shared/api';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib';

interface Props {
  /** A week per entry, block by block (from the API or core's cycleOutline). */
  weeks: CycleWeekDto[];
  weeksPerBlock: number;
  /** Index of the current week in `weeks`; none on a programme card. */
  current?: number;
  /** What the picture shows, for screen readers. */
  label: string;
  /** Small, on the Today card (task 053): ~44 px high, no block names, no week dot. */
  compact?: boolean;
  className?: string;
}

const W = 640;
const H = 172;
const PAD_X = 8;
const TOP = 20;
const BASE = 156;

/**
 * The macrocycle as a heat wave: a column per week, height = share of 1RM, colour = phase.
 * Done weeks are half-lit, the current one is lit and marked with a dot.
 */
export function CycleWave({
  weeks,
  weeksPerBlock,
  current,
  label,
  compact = false,
  className,
}: Props) {
  const { t } = useTranslation();
  const gid = useId().replace(/:/g, '');
  if (weeks.length === 0) return null;

  const lo = Math.min(...weeks.map((w) => w.percent)) - 0.1;
  const hi = Math.max(...weeks.map((w) => w.percent));
  const step = (W - PAD_X * 2) / weeks.length;
  const colW = Math.min(36, step * 0.56);
  const y = (v: number) => BASE - ((v - lo) / (hi - lo)) * (BASE - TOP);
  const cx = (i: number) => PAD_X + step * i + step / 2;
  const pts = weeks.map((w, i) => [cx(i), y(w.percent)] as const);
  const path = pts
    .map(([x, py], i) => {
      if (i === 0) return `M${x},${py}`;
      const [px, ppy] = pts[i - 1];
      const mx = (px + x) / 2;
      return `C${mx},${ppy} ${mx},${py} ${x},${py}`;
    })
    .join(' ');
  const blocks = Math.ceil(weeks.length / Math.max(weeksPerBlock, 1));
  const now = current !== undefined ? pts[current] : undefined;
  const phase = (i: number) => `var(--phase-${weeks[i].phase})`;

  return (
    <figure className={cn('m-0', className)}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        // Squeezed to a strip: the columns and the line read the same, only flatter.
        {...(compact && { height: 44, preserveAspectRatio: 'none' })}
        role="img"
        aria-label={label}
        className="block overflow-visible"
      >
        <defs>
          <linearGradient id={`${gid}-heat`} x1="0" x2="1" y1="0" y2="0">
            {weeks.map((_, i) => (
              <stop
                key={i}
                offset={`${((i + 0.5) / weeks.length) * 100}%`}
                style={{ stopColor: phase(i) }}
              />
            ))}
          </linearGradient>
          <filter id={`${gid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>
        {Array.from({ length: blocks }, (_, b) => {
          const x = PAD_X + step * b * weeksPerBlock;
          return (
            <g key={b}>
              {b > 0 && (
                <line
                  x1={x}
                  x2={x}
                  y1={TOP - 8}
                  y2={BASE + 8}
                  className="stroke-line [stroke-dasharray:3_5]"
                />
              )}
            </g>
          );
        })}
        {weeks.map((w, i) => (
          <rect
            key={i}
            x={cx(i) - colW / 2}
            y={y(w.percent)}
            width={colW}
            height={BASE - y(w.percent) + 6}
            rx={colW / 2}
            style={{ fill: phase(i) }}
            className={cn(
              'transition-opacity duration-(--duration-base)',
              current === undefined
                ? 'opacity-60'
                : i === current
                  ? 'opacity-100'
                  : i < current
                    ? 'opacity-60'
                    : 'opacity-30',
            )}
          />
        ))}
        <path
          d={path}
          fill="none"
          strokeWidth={8}
          opacity={0.5}
          stroke={`url(#${gid}-heat)`}
          filter={`url(#${gid}-glow)`}
        />
        <path
          d={path}
          fill="none"
          strokeWidth={3}
          strokeLinecap="round"
          stroke={`url(#${gid}-heat)`}
        />
        {now && !compact && (
          <g>
            <circle
              cx={now[0]}
              cy={now[1]}
              r="14"
              style={{ fill: phase(current!) }}
              className="opacity-35 [transform-box:fill-box] origin-center motion-safe:animate-[wave-pulse_2.4s_ease-in-out_infinite]"
            />
            <circle
              cx={now[0]}
              cy={now[1]}
              r="7"
              strokeWidth={3}
              className="fill-surface stroke-ink"
            />
          </g>
        )}
      </svg>
      {/* Block names in HTML: they keep their size however wide the wave is drawn. */}
      {!compact && (
        <div className="relative mt-1 h-4" aria-hidden>
          {Array.from({ length: blocks }, (_, b) => (
            <span
              key={b}
              className="absolute top-0 text-[12px] leading-4 font-medium text-ink-muted"
              style={{ left: `${((PAD_X + step * b * weeksPerBlock + 4) / W) * 100}%` }}
            >
              {t('cycle.block', { n: b + 1 })}
            </span>
          ))}
        </div>
      )}
    </figure>
  );
}
