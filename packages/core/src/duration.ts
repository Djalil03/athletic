import type { Equipment, Mechanic } from './catalog';
import { planExercise, isFreeRule, isOneRepMaxRule, type SlotRule } from './progression';
import {
  autoWarmup,
  DEFAULT_DURATION_SETTINGS,
  DEFAULT_WARMUP_SETTINGS,
  estimateDuration,
  type DurationSettings,
} from './workout-v2';

/** The reps an own slot (no range) is counted with, as the plan counts it. */
export const OWN_SLOT_REPS = 10;

/** A slot of a programme template, as far as its length goes (task 062). */
export interface TemplateSlot {
  /** Progression rule per variant. */
  rules: Readonly<Partial<Record<string, SlotRule>>>;
  mechanic: Mechanic | null;
  equipment: readonly Equipment[];
  bodyweightLoaded: boolean;
}

/** Sets and reps of a rule in the first week of the first block. */
export function ruleShape(rule: SlotRule): { sets: number; reps: number } {
  if (isFreeRule(rule)) return { sets: rule.sets, reps: OWN_SLOT_REPS };
  if (rule.type === 'double') return { sets: rule.sets, reps: rule.repsMin };
  if (rule.type === 'linear') return { sets: rule.sets, reps: rule.reps };
  if (isOneRepMaxRule(rule)) {
    // The shape needs no weight: a dummy 1RM is enough to read sets and reps.
    const p = planExercise(
      rule,
      { block: 0, week: 0 },
      {
        oneRepMax: 100,
        exercise: { bodyweightLoaded: false },
      },
    );
    return { sets: p.sets, reps: p.repsMin };
  }
  return { sets: 0, reps: OWN_SLOT_REPS };
}

/**
 * How long one session of a template takes — the same `estimateDuration` the day's plan uses, the
 * warm-up counted for a first lift that gets one (task 062).
 */
export function templateSessionMinutes(
  variant: string | undefined,
  slots: readonly TemplateSlot[],
  settings: DurationSettings = DEFAULT_DURATION_SETTINGS,
): number | null {
  const shaped = slots.flatMap((s) => {
    const rule =
      (variant ? s.rules[variant] : undefined) ??
      Object.values(s.rules).find((r) => r !== undefined);
    return rule ? [{ slot: s, ...ruleShape(rule) }] : [];
  });
  const [head] = shaped;
  if (!head) return null;
  const first = head.slot;
  return estimateDuration(
    {
      exercises: shaped.map((x) => ({ sets: x.sets, reps: x.reps, mechanic: x.slot.mechanic })),
      warmup: autoWarmup(first, DEFAULT_WARMUP_SETTINGS.minAutoLoad, 0),
    },
    settings,
  );
}

/** A programme's session length: the mean over the workouts of its week, to 5 minutes. */
export function programSessionMinutes(
  variant: string | undefined,
  sessions: readonly (readonly TemplateSlot[])[],
  settings: DurationSettings = DEFAULT_DURATION_SETTINGS,
): number | null {
  const each = sessions
    .map((slots) => templateSessionMinutes(variant, slots, settings))
    .filter((m): m is number => m !== null);
  if (each.length === 0) return null;
  const mean = each.reduce((a, b) => a + b, 0) / each.length;
  return Math.max(settings.roundTo, Math.round(mean / settings.roundTo) * settings.roundTo);
}
