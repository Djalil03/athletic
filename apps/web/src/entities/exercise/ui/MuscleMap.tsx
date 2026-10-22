import type { Muscle } from '@athletic/core';
import { useTranslation } from 'react-i18next';
import { currentLocale } from '@/shared/i18n';
import { cn } from '@/shared/lib';
import { BACK, FRONT, type MuscleMapView } from './muscle-map.data';

type Side = 'both' | 'front' | 'back';

interface Props {
  primary: readonly string[];
  secondary?: readonly string[];
  /** Both by default; one side when every lit muscle is on it. */
  side?: Side;
  size?: 'sm' | 'md';
}

/** The right half of each view mirrors the left (the asset's own convention). */
const MIRROR = 'matrix(-1 0 0 1 200 0)';

const onSide = (view: MuscleMapView, m: string) => (view.muscles[m as Muscle]?.length ?? 0) > 0;

/** The sides to draw: what was asked, or the one side all the lit muscles are on. */
export function sidesOf(lit: readonly string[], side: Side = 'both'): ('front' | 'back')[] {
  if (side !== 'both') return [side];
  if (lit.length > 0 && lit.every((m) => onSide(FRONT, m) && !onSide(BACK, m))) return ['front'];
  if (lit.length > 0 && lit.every((m) => onSide(BACK, m) && !onSide(FRONT, m))) return ['back'];
  return ['front', 'back'];
}

/**
 * The body map (task 030, SPEC exercise-catalog 7): primary muscles in the accent, secondary ones
 * in a weaker accent, both outlined in accent-ink so they hold 3:1 against the rest of the body.
 * Colour is never alone: the label says it in words, and the card lists the muscles under it.
 */
export function MuscleMap({ primary, secondary = [], side = 'both', size = 'md' }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const words = (keys: readonly string[]) =>
    keys.map((m) => t(`catalog.muscle.${m}`).toLocaleLowerCase(locale)).join(', ');
  const label = [
    primary.length ? `${t('card.primary')}: ${words(primary)}.` : '',
    secondary.length ? `${t('card.secondary')}: ${words(secondary)}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  const sides = sidesOf([...primary, ...secondary], side);

  return (
    <div
      role="img"
      aria-label={label}
      className={cn('flex justify-center gap-4', size === 'sm' ? 'h-24' : 'h-60')}
    >
      {sides.map((s) => (
        <BodySide
          key={s}
          view={s === 'front' ? FRONT : BACK}
          primary={primary}
          secondary={secondary}
        />
      ))}
    </div>
  );
}

function BodySide({
  view,
  primary,
  secondary,
}: {
  view: MuscleMapView;
  primary: readonly string[];
  secondary: readonly string[];
}) {
  const half = (mirrored: boolean) => (
    <g transform={mirrored ? MIRROR : undefined}>
      {view.body.map((d) => (
        <path key={d} d={d} className="fill-surface-sunken dark:fill-line" />
      ))}
      {(Object.entries(view.muscles) as [Muscle, readonly string[]][]).map(([m, paths]) =>
        paths.map((d) => (
          <path
            key={`${m}:${d}`}
            d={d}
            data-muscle={m}
            data-lit={
              primary.includes(m) ? 'primary' : secondary.includes(m) ? 'secondary' : undefined
            }
            className={cn(
              '[stroke-linejoin:round]',
              primary.includes(m)
                ? 'fill-accent stroke-accent-ink [stroke-width:1] motion-safe:animate-[muscle-fill_var(--duration-slow)_ease-out]'
                : secondary.includes(m)
                  ? 'fill-accent/35 stroke-accent-ink [stroke-width:1]'
                  : 'fill-surface stroke-line-strong [stroke-width:0.8] dark:fill-surface-sunken',
            )}
          />
        )),
      )}
    </g>
  );
  return (
    <svg viewBox={view.viewBox} aria-hidden className="h-full w-auto overflow-visible">
      {half(false)}
      {half(true)}
    </svg>
  );
}
