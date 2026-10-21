/**
 * What the athlete changed in a workout against its plan, as far as it can be remembered in
 * their own version of the programme (task 014, SPEC notebook P1): a replaced, hidden or added
 * exercise, the order, the number of sets. Weights and reps are the plan's and the review's job.
 */
import type { AddedSlot, ProgramOverrides } from './overrides';

/** One slot of the session's plan, in plan order (template or added, after the overrides). */
export interface PlannedSlotRef {
  id: string;
  source: 'template' | 'added';
  exerciseId: string;
  /** Sets the plan prescribes this time. */
  sets: number;
  /** A deload week prescribes its own sets: doing other sets then is not a change to keep. */
  deload?: boolean;
}

/** One exercise as logged, in the order it was done. */
export interface LoggedExercise {
  /** The planned slot it was done in; null = added during the workout. */
  slotId: string | null;
  exerciseId: string;
  /** How many sets were logged. */
  sets: number;
}

export type WorkoutChange =
  | { kind: 'replace'; slotId: string; exerciseId: string }
  | { kind: 'hide'; slotId: string }
  | {
      kind: 'add';
      id: string;
      sessionId: string;
      exerciseId: string;
      sets: number;
      position: number;
    }
  /**
   * Everything done, in order: planned slot ids and the ids of exercises added this time
   * (`newIds`; their place is kept only if the add is remembered too).
   */
  | { kind: 'reorder'; sessionId: string; order: string[]; newIds: string[] }
  | { kind: 'sets'; slotId: string; sets: number };

/**
 * The changes of a logged workout, in plan order (hidden and replaced first by slot, then the
 * added ones, then the order). An exercise added during the workout gets `newId(loggedIndex)`
 * as its slot id — the same for the same workout, so the list can be shown and then remembered.
 * The order is a change only when the planned slots that were done came in another order.
 */
export function diffWorkout(
  session: { id: string; slots: readonly PlannedSlotRef[] },
  logged: readonly LoggedExercise[],
  newId: (loggedIndex: number) => string,
): WorkoutChange[] {
  const planned = new Map(session.slots.map((s) => [s.id, s]));
  const matched = new Map<string, { entry: LoggedExercise; index: number }>();
  const extra: { entry: LoggedExercise; index: number }[] = [];
  logged.forEach((entry, index) => {
    // A slot logged twice: the second one is just another exercise.
    if (entry.slotId !== null && planned.has(entry.slotId) && !matched.has(entry.slotId)) {
      matched.set(entry.slotId, { entry, index });
    } else {
      extra.push({ entry, index });
    }
  });

  const changes: WorkoutChange[] = [];
  for (const slot of session.slots) {
    const done = matched.get(slot.id);
    if (!done) {
      changes.push({ kind: 'hide', slotId: slot.id });
      continue;
    }
    if (done.entry.exerciseId !== slot.exerciseId) {
      changes.push({ kind: 'replace', slotId: slot.id, exerciseId: done.entry.exerciseId });
    }
    if (!slot.deload && done.entry.sets !== slot.sets && done.entry.sets > 0) {
      changes.push({ kind: 'sets', slotId: slot.id, sets: done.entry.sets });
    }
  }
  for (const { entry, index } of extra) {
    if (entry.sets === 0) continue;
    changes.push({
      kind: 'add',
      id: newId(index),
      sessionId: session.id,
      exerciseId: entry.exerciseId,
      sets: entry.sets,
      position: index,
    });
  }

  const keptInPlan = session.slots.filter((s) => matched.has(s.id)).map((s) => s.id);
  const keptAsDone = [...matched.entries()]
    .sort((a, b) => a[1].index - b[1].index)
    .map(([id]) => id);
  if (keptInPlan.some((id, i) => id !== keptAsDone[i])) {
    const slotAt = new Map([...matched.entries()].map(([id, m]) => [m.index, id]));
    const order: string[] = [];
    const newIds: string[] = [];
    logged.forEach((entry, index) => {
      const slotId = slotAt.get(index);
      if (slotId !== undefined) order.push(slotId);
      else if (entry.sets > 0) {
        order.push(newId(index));
        newIds.push(newId(index));
      }
    });
    changes.push({ kind: 'reorder', sessionId: session.id, order, newIds });
  }
  return changes;
}

const clone = (o: ProgramOverrides): ProgramOverrides => ({
  slots: Object.fromEntries(Object.entries(o.slots).map(([id, s]) => [id, { ...s }])),
  added: o.added.map((a) => ({ ...a })),
});

/**
 * The athlete's version with these changes remembered. Applying the same changes again gives
 * the same result: an added slot is kept by its id. Added slots go in first, so the order can
 * place them; a change to an added slot edits it (hiding one removes it).
 */
export function mergeOverrides(
  overrides: ProgramOverrides,
  changes: readonly WorkoutChange[],
): ProgramOverrides {
  const next = clone(overrides);
  const added = (id: string): AddedSlot | undefined => next.added.find((a) => a.id === id);
  const slot = (id: string) => (next.slots[id] ??= {});

  const byKind = (k: WorkoutChange['kind']) => changes.filter((c) => c.kind === k);
  for (const c of byKind('add')) {
    if (c.kind !== 'add') continue;
    const entry: AddedSlot = {
      id: c.id,
      sessionId: c.sessionId,
      exerciseId: c.exerciseId,
      sets: c.sets,
      position: c.position,
    };
    const at = next.added.findIndex((a) => a.id === c.id);
    if (at >= 0) next.added[at] = entry;
    else next.added.push(entry);
  }
  for (const c of changes) {
    switch (c.kind) {
      case 'replace': {
        const a = added(c.slotId);
        if (a) a.exerciseId = c.exerciseId;
        else slot(c.slotId).exerciseId = c.exerciseId;
        break;
      }
      case 'sets': {
        const a = added(c.slotId);
        if (a) a.sets = c.sets;
        else slot(c.slotId).sets = c.sets;
        break;
      }
      case 'hide':
        if (added(c.slotId)) next.added = next.added.filter((a) => a.id !== c.slotId);
        else slot(c.slotId).hidden = true;
        break;
      case 'add':
      case 'reorder':
        break;
    }
  }
  for (const c of byKind('reorder')) {
    if (c.kind !== 'reorder') continue;
    const fresh = new Set(c.newIds);
    c.order.forEach((id, position) => {
      const a = added(id);
      if (a) a.position = position;
      // An exercise added this time and not remembered has no slot to place.
      else if (!fresh.has(id)) slot(id).position = position;
    });
  }
  return next;
}

/** The version without the edits to these slots and without these added slots (all if none). */
export function resetOverrides(
  overrides: ProgramOverrides,
  slotIds?: readonly string[],
): ProgramOverrides {
  if (!slotIds) return { slots: {}, added: [] };
  const drop = new Set(slotIds);
  return {
    slots: Object.fromEntries(
      Object.entries(overrides.slots)
        .filter(([id]) => !drop.has(id))
        .map(([id, s]) => [id, { ...s }]),
    ),
    added: overrides.added.filter((a) => !drop.has(a.id)).map((a) => ({ ...a })),
  };
}
