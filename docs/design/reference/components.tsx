/* Athletic design system — React components. Built into components/bundle.js (window.Athletic). */
/* React comes from the page (window.React). */
const React: any = (window as any).React;
const { useState, useEffect, useRef, useId } = React;

type Children = any;
const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** 32.5 → "32,5" (ru/kk decimal comma). */
export function formatKg(value: number, locale = 'ru'): string {
  const rounded = Math.round(value * 100) / 100;
  return locale === 'en' ? String(rounded) : String(rounded).replace('.', ',');
}

// ---------------------------------------------------------------------------
// Icons (stroke = currentColor)
// ---------------------------------------------------------------------------

const Icon = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const ICONS = { check: 'M5 12.5l4.5 4.5L19 7.5', minus: 'M6 12h12', plus: 'M12 6v12M6 12h12', up: 'M12 19V5M6 11l6-6 6 6', down: 'M12 5v14M6 13l6 6 6-6' };

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'accent';
  size?: 'md' | 'lg';
  block?: boolean;
  children?: Children;
  [rest: string]: any;
}
export function Button({ variant = 'secondary', size = 'md', block, className, children, ...rest }: ButtonProps) {
  return (
    <button {...rest} className={cx('at-btn', `at-btn--${variant}`, `at-btn--${size}`, block && 'at-btn--block', className)}>
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

export interface TextFieldProps {
  label: string;
  hint?: string;
  error?: string;
  suffix?: string;
  [rest: string]: any;
}
export function TextField({ label, hint, error, suffix, className, ...rest }: TextFieldProps) {
  const id = useId();
  return (
    <div className={cx('at-field', error && 'at-field--error', className)}>
      <label className="at-field__label" htmlFor={id}>{label}</label>
      <div className="at-field__box">
        <input id={id} className="at-field__input" aria-invalid={error ? true : undefined} aria-describedby={hint || error ? `${id}-note` : undefined} {...rest} />
        {suffix && <span className="at-field__suffix">{suffix}</span>}
      </div>
      {(error || hint) && (
        <p id={`${id}-note`} className="at-field__note">{error ?? hint}</p>
      )}
    </div>
  );
}

export interface StepperProps {
  value: number;
  onChange?: (v: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label: string;
  decreaseLabel?: string;
  increaseLabel?: string;
}
export function Stepper({ value, onChange, min = 0, max = 999, step = 1, label, decreaseLabel = '−', increaseLabel = '+' }: StepperProps) {
  const set = (v: number) => onChange?.(Math.min(max, Math.max(min, v)));
  return (
    <div className="at-stepper" role="group" aria-label={label}>
      <button type="button" className="at-stepper__btn" aria-label={decreaseLabel} onClick={() => set(value - step)} disabled={value <= min}>
        <Icon d={ICONS.minus} size={18} />
      </button>
      <span className="at-stepper__value numeral-md" aria-live="polite">{value}</span>
      <button type="button" className="at-stepper__btn" aria-label={increaseLabel} onClick={() => set(value + step)} disabled={value >= max}>
        <Icon d={ICONS.plus} size={18} />
      </button>
    </div>
  );
}

export interface SegmentedOption { value: string; label: string; hint?: string }
export interface SegmentedControlProps {
  options: SegmentedOption[];
  value: string;
  onChange?: (v: string) => void;
  label: string;
}
export function SegmentedControl({ options, value, onChange, label }: SegmentedControlProps) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className="at-seg" role="radiogroup" aria-label={label} style={{ '--at-seg-count': options.length, '--at-seg-index': index } as any}>
      <span className="at-seg__thumb" aria-hidden="true" />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={cx('at-seg__opt', o.value === value && 'is-active')}
          onClick={() => onChange?.(o.value)}
        >
          <span className="at-seg__label">{o.label}</span>
          {o.hint && <span className="at-seg__hint">{o.hint}</span>}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Surfaces
// ---------------------------------------------------------------------------

export interface CardProps { tone?: 'flat' | 'raised' | 'glass'; children?: Children; [rest: string]: any }
export function Card({ tone = 'flat', className, children, ...rest }: CardProps) {
  return (
    <div {...rest} className={cx('at-card', `at-card--${tone}`, className)}>
      {children}
    </div>
  );
}

export type Tone = 'neutral' | 'accent' | 'accumulation' | 'intensification' | 'realization' | 'deload';
export interface BadgeProps { tone?: Tone; dot?: boolean; children?: Children }
export function Badge({ tone = 'neutral', dot = tone !== 'neutral' && tone !== 'accent', children }: BadgeProps) {
  return (
    <span className={cx('at-badge', `at-badge--${tone}`)}>
      {dot && <span className="at-badge__dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

export interface StatNumberProps {
  value: string;
  unit?: string;
  label: string;
  delta?: { value: string; direction: 'up' | 'down' | 'flat' };
  tone?: 'ink' | 'accent' | Exclude<Tone, 'neutral' | 'accent'>;
  size?: 'xl' | 'lg';
}
export function StatNumber({ value, unit, label, delta, tone = 'ink', size = 'lg' }: StatNumberProps) {
  return (
    <div className={cx('at-stat', `at-stat--${tone}`)}>
      <span className="at-stat__label caption">{label}</span>
      <span className="at-stat__row">
        <span className={cx('at-stat__value', size === 'xl' ? 'numeral-xl' : 'numeral-lg')}>{value}</span>
        {unit && <span className="at-stat__unit">{unit}</span>}
      </span>
      {delta && (
        <span className={cx('at-stat__delta', `is-${delta.direction}`)}>
          {delta.direction !== 'flat' && <Icon d={delta.direction === 'up' ? ICONS.up : ICONS.down} size={14} />}
          {delta.value}
        </span>
      )}
    </div>
  );
}

export type Phase = 'accumulation' | 'intensification' | 'realization' | 'deload';
export interface WavePoint { phase: Phase; intensity: number }
export interface CycleWaveProps {
  /** One entry per week of the macrocycle, intensity as share of 1RM (0..1). */
  weeks: WavePoint[];
  weeksPerBlock: number;
  /** 0-based index of the current week in `weeks`. */
  current: number;
  blockLabel?: (n: number) => string;
  label: string;
}
/** The macrocycle as a heat wave: a column per week, height = intensity, colour = phase. */
export function CycleWave({ weeks, weeksPerBlock, current, blockLabel = (n) => `Блок ${n}`, label }: CycleWaveProps) {
  const gid = useId().replace(/:/g, '');
  const W = 640, H = 200, padX = 8, top = 20, base = 156;
  const lo = Math.min(...weeks.map((w) => w.intensity)) - 0.1;
  const hi = Math.max(...weeks.map((w) => w.intensity));
  const step = (W - padX * 2) / weeks.length;
  const colW = Math.min(36, step * 0.56);
  const y = (v: number) => base - ((v - lo) / (hi - lo)) * (base - top);
  const cxOf = (i: number) => padX + step * i + step / 2;
  const pts = weeks.map((w, i) => [cxOf(i), y(w.intensity)] as const);
  const path = pts
    .map(([x, yy], i) => {
      if (i === 0) return `M${x},${yy}`;
      const [px, py] = pts[i - 1]!;
      const mx = (px + x) / 2;
      return `C${mx},${py} ${mx},${yy} ${x},${yy}`;
    })
    .join(' ');
  const blocks = Math.ceil(weeks.length / weeksPerBlock);
  return (
    <figure className="at-wave" aria-label={label}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={label}>
        <defs>
          <linearGradient id={`${gid}-heat`} x1="0" x2="1" y1="0" y2="0">
            {weeks.map((w, i) => (
              <stop key={i} offset={`${((i + 0.5) / weeks.length) * 100}%`} style={{ stopColor: `var(--phase-${w.phase})` }} />
            ))}
          </linearGradient>
          <filter id={`${gid}-glow`} x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>
        {Array.from({ length: blocks }, (_, b) => (
          <g key={b}>
            {b > 0 && <line x1={padX + step * b * weeksPerBlock} x2={padX + step * b * weeksPerBlock} y1={top - 8} y2={base + 8} className="at-wave__divider" />}
            <text x={padX + step * b * weeksPerBlock + 4} y={H - 10} className="at-wave__block">{blockLabel(b + 1)}</text>
          </g>
        ))}
        {weeks.map((w, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <rect
              key={i}
              x={cxOf(i) - colW / 2}
              y={y(w.intensity)}
              width={colW}
              height={base - y(w.intensity) + 6}
              rx={colW / 2}
              className={cx('at-wave__col', done && 'is-done', now && 'is-now')}
              style={{ fill: `var(--phase-${w.phase})` }}
            />
          );
        })}
        <path d={path} className="at-wave__glow" stroke={`url(#${gid}-heat)`} filter={`url(#${gid}-glow)`} />
        <path d={path} className="at-wave__line" stroke={`url(#${gid}-heat)`} />
        {pts[current] && (
          <g className="at-wave__now">
            <circle cx={pts[current]![0]} cy={pts[current]![1]} r="14" className="at-wave__pulse" style={{ fill: `var(--phase-${weeks[current]!.phase})` }} />
            <circle cx={pts[current]![0]} cy={pts[current]![1]} r="7" className="at-wave__dot" />
          </g>
        )}
      </svg>
    </figure>
  );
}

export interface OneRepMaxGaugeProps {
  value: number;
  previous?: number;
  /** Value at a full ring (defaults to previous × 1.25 or value × 1.25). */
  scaleMax?: number;
  unit?: string;
  label: string;
  locale?: string;
  animate?: boolean;
}
/** The 1RM as a heat ring that sweeps up and counts on mount — the signature of the result screen. */
export function OneRepMaxGauge({ value, previous, scaleMax, unit = 'кг', label, locale = 'ru', animate = true }: OneRepMaxGaugeProps) {
  const gid = useId().replace(/:/g, '');
  const max = scaleMax ?? Math.max(value, previous ?? 0) * 1.25;
  const target = Math.min(1, value / max);
  const from = previous !== undefined ? Math.min(1, previous / max) : 0;
  const [t, setT] = useState(animate && !reducedMotion() ? 0 : 1);
  useEffect(() => {
    if (!animate || reducedMotion()) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 900);
      setT(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, animate]);

  const shown = (previous ?? 0) + (value - (previous ?? 0)) * t;
  const frac = from + (target - from) * t;
  const R = 92, C = 2 * Math.PI * R, ARC = 0.75;
  const delta = previous !== undefined ? value - previous : null;
  return (
    <div className="at-gauge" role="img" aria-label={`${label}: ${formatKg(value, locale)} ${unit}`}>
      <svg viewBox="0 0 240 240" width="240" height="240" aria-hidden="true">
        <defs>
          <linearGradient id={`${gid}-heat`} x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" style={{ stopColor: 'var(--phase-accumulation)' }} />
            <stop offset="55%" style={{ stopColor: 'var(--accent)' }} />
            <stop offset="100%" style={{ stopColor: 'var(--phase-realization)' }} />
          </linearGradient>
        </defs>
        <g transform="rotate(135 120 120)">
          <circle cx="120" cy="120" r={R} className="at-gauge__track" strokeDasharray={`${C * ARC} ${C}`} />
          {previous !== undefined && <circle cx="120" cy="120" r={R} className="at-gauge__prev" strokeDasharray={`${C * ARC * from} ${C}`} />}
          <circle cx="120" cy="120" r={R} className="at-gauge__fill" stroke={`url(#${gid}-heat)`} strokeDasharray={`${C * ARC * frac} ${C}`} />
        </g>
      </svg>
      <div className="at-gauge__center">
        <span className="at-gauge__label caption">{label}</span>
        <span className="at-gauge__value numeral-lg">{formatKg(Math.round(shown * 10) / 10, locale)}</span>
        <span className="at-gauge__unit">{unit}</span>
        {delta !== null && delta !== 0 && (
          <span className={cx('at-gauge__delta', delta > 0 ? 'is-up' : 'is-down')}>
            {delta > 0 ? '+' : '−'}
            {formatKg(Math.abs(Math.round(delta * 10) / 10), locale)} {unit}
          </span>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Training
// ---------------------------------------------------------------------------

export interface SetRowProps {
  index: number;
  load: string;
  reps: number;
  done: boolean;
  phase?: Phase;
  unit?: string;
  onLoadChange?: (v: string) => void;
  onRepsChange?: (v: number) => void;
  onToggle?: () => void;
  setLabel?: string;
}
/** One set: weight, reps stepper and a done disc that fills with the phase colour. */
export function SetRow({ index, load, reps, done, phase = 'accumulation', unit = 'кг', onLoadChange, onRepsChange, onToggle, setLabel }: SetRowProps) {
  const label = setLabel ?? `Подход ${index}`;
  return (
    <div className={cx('at-set', done && 'is-done')} style={{ '--at-phase': `var(--phase-${phase})` } as any}>
      <span className="at-set__index numeral-md" aria-hidden="true">{index}</span>
      <label className="at-set__load">
        <input className="at-set__input numeral-md" inputMode="decimal" value={load} onChange={(e: any) => onLoadChange?.(e.target.value)} aria-label={`${label}, ${unit}`} />
        <span className="at-set__unit">{unit}</span>
      </label>
      <Stepper value={reps} onChange={onRepsChange} min={0} max={50} label={`${label}, повторения`} />
      <button type="button" role="checkbox" aria-checked={done} aria-label={label} className="at-set__done" onClick={onToggle}>
        <Icon d={ICONS.check} size={22} />
      </button>
    </div>
  );
}

/** Same values as the API (workouts.readiness). */
export type Readiness = 'green' | 'orange' | 'red';
export interface ReadinessLightsProps {
  value: Readiness | null;
  onChange?: (v: Readiness) => void;
  labels?: Record<Readiness, string>;
  question: string;
}
/** Three lamps. The chosen one lights up; the others dim. */
export function ReadinessLights({ value, onChange, labels = { green: 'Хорошо', orange: 'Средне', red: 'Плохо' }, question }: ReadinessLightsProps) {
  const name = useId();
  return (
    <fieldset className={cx('at-ready', value && 'has-value')}>
      <legend className="at-ready__q">{question}</legend>
      <div className="at-ready__row">
        {(['green', 'orange', 'red'] as Readiness[]).map((r) => (
          <label key={r} className={cx('at-ready__opt', `at-ready--${r}`, value === r && 'is-on')}>
            <input type="radio" name={name} value={r} checked={value === r} onChange={() => onChange?.(r)} />
            <span className="at-ready__lamp" aria-hidden="true" />
            <span className="at-ready__label">{labels[r]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// ---------------------------------------------------------------------------

(window as any).Athletic = {
  Button,
  TextField,
  Stepper,
  SegmentedControl,
  Card,
  Badge,
  StatNumber,
  CycleWave,
  OneRepMaxGauge,
  SetRow,
  ReadinessLights,
  formatKg,
};
