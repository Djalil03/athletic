import { curveMonotoneX } from '@visx/curve';
import { ParentSize } from '@visx/responsive';
import { scaleLinear, scaleUtc } from '@visx/scale';
import { AreaClosed, LinePath } from '@visx/shape';
import { useId, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { OneRepMaxPointDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatDay, formatKg, formatMonth, formatSignedKg } from '@/shared/lib';
import { READINESS_COLOR } from '../config/readiness';

interface Props {
  /** Oldest first, from GET /me/progress/one-rep-max. */
  points: OneRepMaxPointDto[];
  /** The exercise, for the accessible description. */
  name: string;
  height?: number;
}

const MARGIN = { top: 14, right: 14, bottom: 26, left: 38 };
const DAY = 86_400_000;
const time = (p: OneRepMaxPointDto) => Date.parse(`${p.date}T00:00:00Z`);

/**
 * The 1RM over time: a line with an accent fill, the background in bands of the week's phase,
 * the points in the readiness colour of their workout. Hover, tap or the arrow keys show a
 * point; the same data is in a table for screen readers.
 */
export function OneRepMaxChart({ points, name, height = 220 }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);

  const label = t('progress.chartLabel', {
    name,
    n: points.length,
    min: formatKg(min, locale),
    max: formatKg(max, locale),
  });
  const kgOrKeep = (v: number) =>
    v === 0 ? t('progress.keep') : `${formatSignedKg(v, locale)} ${t('today.kg')}`;
  const describe = (p: OneRepMaxPointDto) => {
    // A step between blocks: what the athlete chose and what was advised (task 011).
    if (p.source === 'review' && p.review) {
      return t('progress.reviewPoint', {
        chosen: kgOrKeep(p.review.chosen),
        recommended: kgOrKeep(p.review.recommended),
      });
    }
    if (p.outcome) return t(`progress.outcome.${p.outcome}`);
    return p.source === 'workout' || p.source === 'review' ? '' : t(`progress.source.${p.source}`);
  };

  return (
    <figure className="m-0 flex flex-col gap-3">
      <div style={{ height }}>
        <ParentSize debounceTime={50}>
          {({ width }) =>
            width > 0 && (
              <Plot
                points={points}
                width={width}
                height={height}
                label={label}
                describe={describe}
              />
            )
          }
        </ParentSize>
      </div>
      <figcaption className="flex flex-col gap-1">
        <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0" aria-hidden>
          {(['green', 'orange', 'red'] as const).map((r) => (
            <li key={r} className="body-sm flex items-center gap-1.5 text-ink-muted">
              <span className="size-2.5 rounded-pill" style={{ background: READINESS_COLOR[r] }} />
              {t(`today.ready.${r}`)}
            </li>
          ))}
        </ul>
        <span className="body-sm text-ink-muted" aria-hidden>
          {t('progress.legendPhase')}
        </span>
      </figcaption>
      {/* sr-only on the wrapper: a <table> ignores the 1px box and would widen the page. */}
      <div className="sr-only">
        <table>
          <caption>{name}</caption>
          <tbody>
            {points.map((p, i) => (
              <tr key={i}>
                <td>{formatDay(p.date, locale, true)}</td>
                <td>
                  {formatKg(p.value, locale)} {t('today.kg')}
                </td>
                <td>
                  {[p.readiness ? t(`progress.readiness.${p.readiness}`) : '', describe(p)]
                    .filter(Boolean)
                    .join(', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

function Plot({
  points,
  width,
  height,
  label,
  describe,
}: {
  points: OneRepMaxPointDto[];
  width: number;
  height: number;
  /** The chart in words; arrow keys then walk the points (announced by the tooltip). */
  label: string;
  describe: (p: OneRepMaxPointDto) => string;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const gid = useId().replace(/:/g, '');
  const [active, setActive] = useState<number | null>(null);

  const innerW = width - MARGIN.left - MARGIN.right;
  const innerH = height - MARGIN.top - MARGIN.bottom;
  const times = points.map(time);
  const values = points.map((p) => p.value);
  // One point (or one day) still needs a span to sit in the middle of.
  const t0 = Math.min(...times);
  const t1 = Math.max(...times);
  const [from, to] = t0 === t1 ? [t0 - 3 * DAY, t1 + 3 * DAY] : [t0, t1];
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pad = Math.max((hi - lo) * 0.12, hi * 0.02, 1);

  const x = scaleUtc({ domain: [new Date(from), new Date(to)], range: [0, innerW] });
  const y = scaleLinear({ domain: [lo - pad, hi + pad], range: [innerH, 0], nice: true });
  const px = (i: number) => x(new Date(times[i]));
  const py = (i: number) => y(values[i]);

  // Phase bands: each point owns the span halfway to its neighbours; same-phase runs merge.
  const bands: { x0: number; x1: number; phase: string }[] = [];
  points.forEach((p, i) => {
    const x0 = i === 0 ? 0 : (px(i - 1) + px(i)) / 2;
    const x1 = i === points.length - 1 ? innerW : (px(i) + px(i + 1)) / 2;
    if (!p.phase) return;
    const last = bands.at(-1);
    if (last && last.phase === p.phase && Math.abs(last.x1 - x0) < 0.5) last.x1 = x1;
    else bands.push({ x0, x1, phase: p.phase });
  });

  // Over most of a year days repeat ("1 янв" twice): label months with their year instead.
  const tickLabel = to - from > 300 * DAY ? formatMonth : formatDay;

  // d3 rounds to nice dates and may return more ticks than asked: keep every n-th.
  const tickCount = Math.max(2, Math.min(4, Math.floor(innerW / 90)));
  const allTicks = x.ticks(tickCount);
  const xTicks = allTicks.filter((_, i) => i % Math.ceil(allTicks.length / tickCount) === 0);

  const dense = innerW / points.length < 12;
  const radius = dense ? 2.5 : 5;

  const nearest = (clientX: number, rect: DOMRect) => {
    const at = clientX - rect.left - MARGIN.left;
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(px(i) - at) < Math.abs(px(best) - at)) best = i;
    }
    return best;
  };
  const onPointer = (e: PointerEvent<SVGRectElement>) =>
    setActive(nearest(e.clientX, e.currentTarget.ownerSVGElement!.getBoundingClientRect()));
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const last = points.length - 1;
    const move: Record<string, number> = {
      ArrowLeft: Math.max(0, (active ?? last) - 1),
      ArrowRight: Math.min(last, (active ?? last) + 1),
      Home: 0,
      End: last,
    };
    if (e.key in move) {
      e.preventDefault();
      setActive(move[e.key]);
    } else if (e.key === 'Escape') setActive(null);
  };

  const shown = active !== null ? points[active] : null;
  const tipLeft =
    active !== null ? Math.min(Math.max(px(active) + MARGIN.left, 70), width - 70) : 0;

  return (
    <div className="relative">
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={label}
        tabIndex={0}
        onKeyDown={onKey}
        onFocus={() => setActive((a) => a ?? points.length - 1)}
        onBlur={() => setActive(null)}
        className="block touch-pan-y overflow-visible rounded-md"
      >
        <defs>
          <linearGradient id={`${gid}-fill`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" style={{ stopColor: 'var(--accent)', stopOpacity: 0.28 }} />
            <stop offset="100%" style={{ stopColor: 'var(--accent)', stopOpacity: 0 }} />
          </linearGradient>
        </defs>
        <g transform={`translate(${MARGIN.left},${MARGIN.top})`}>
          {bands.map((b, i) => (
            <rect
              key={i}
              x={b.x0}
              y={0}
              width={Math.max(0, b.x1 - b.x0)}
              height={innerH}
              style={{ fill: `var(--phase-${b.phase})` }}
              opacity={0.1}
            />
          ))}
          {y.ticks(4).map((v) => (
            <g key={v}>
              <line x1={0} x2={innerW} y1={y(v)} y2={y(v)} className="stroke-line" />
              <text
                x={-8}
                y={y(v)}
                dy="0.32em"
                textAnchor="end"
                className="fill-ink-muted font-sans text-[12px]"
              >
                {formatKg(v, locale)}
              </text>
            </g>
          ))}
          {xTicks.map((d) => (
            <text
              key={d.getTime()}
              x={x(d)}
              y={innerH + 18}
              // Edge labels lean inwards so they are not cut off.
              textAnchor={x(d) < 24 ? 'start' : x(d) > innerW - 24 ? 'end' : 'middle'}
              className="fill-ink-muted font-sans text-[12px]"
            >
              {tickLabel(d.toISOString().slice(0, 10), locale)}
            </text>
          ))}
          <AreaClosed
            data={points}
            x={(_, i) => px(i)}
            y={(_, i) => py(i)}
            yScale={y}
            curve={curveMonotoneX}
            fill={`url(#${gid}-fill)`}
          />
          <LinePath
            data={points}
            x={(_, i) => px(i)}
            y={(_, i) => py(i)}
            curve={curveMonotoneX}
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="fill-none stroke-accent"
          />
          {active !== null && (
            <line
              x1={px(active)}
              x2={px(active)}
              y1={0}
              y2={innerH}
              className="stroke-line-strong"
              strokeDasharray="3 4"
            />
          )}
          {points.map((p, i) => {
            const last = i === points.length - 1;
            const r = i === active ? radius + 3 : last ? Math.max(radius, 5) + 2 : radius;
            return (
              <circle
                key={i}
                cx={px(i)}
                cy={py(i)}
                r={r}
                strokeWidth={dense && !last && i !== active ? 1.5 : 2.5}
                // Review points (steps between blocks) are ringed in accent.
                className={p.source === 'review' ? 'stroke-accent' : 'stroke-surface-raised'}
                style={{ fill: p.readiness ? READINESS_COLOR[p.readiness] : 'var(--ink-muted)' }}
              />
            );
          })}
          <rect
            width={innerW}
            height={innerH}
            fill="transparent"
            onPointerMove={onPointer}
            onPointerDown={onPointer}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setActive(null)}
          />
        </g>
      </svg>
      {shown && (
        <div
          className="pointer-events-none absolute top-0 flex -translate-x-1/2 flex-col items-center rounded-md bg-surface-sunken px-3 py-1.5 text-center shadow-md"
          style={{ left: tipLeft }}
          aria-live="polite"
        >
          <span className="caption text-ink-muted">{formatDay(shown.date, locale)}</span>
          <span className="label tabular-nums">
            {formatKg(shown.value, locale)} {t('today.kg')}
          </span>
          {(shown.readiness || describe(shown)) && (
            <span className="caption text-ink-muted">
              {[shown.readiness ? t(`progress.readiness.${shown.readiness}`) : '', describe(shown)]
                .filter(Boolean)
                .join(', ')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
