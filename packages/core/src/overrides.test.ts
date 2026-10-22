import { describe, expect, it } from 'vitest';
import {
  applyOverrides,
  diffWorkout,
  effectiveRule,
  emptyOverrides,
  mergeOverrides,
  planExercise,
  resetOverrides,
  validateOverrides,
  type OverridableSlot,
  type PlannedSlotRef,
  type ProgramOverrides,
  type FreeRule,
  type OneRepMaxRule,
  type ProgressionRule,
} from './index';

const wave: ProgressionRule = {
  type: 'repWave',
  sets: 3,
  weeks: [{ reps: [6, 8] }, { reps: [4, 5] }, { reps: [2, 3] }, { deload: true }],
};
const straight = (sets: number): ProgressionRule => ({ type: 'straight', sets, reps: 12 });
const slot = (
  id: string,
  exerciseId: string,
  role: 'main' | 'accessory',
  rule: ProgressionRule,
): OverridableSlot => ({ id, exerciseId, role, rules: { strength: rule } });

// Session B of streetlifting, simplified: dips (main), calves and the gripper (accessories).
const B = {
  id: 'B',
  exercises: [
    slot('b-dips', 'dip', 'main', wave),
    slot('b-calves', 'calf-raise', 'accessory', straight(3)),
    slot('b-gripper', 'gripper', 'accessory', straight(3)),
  ],
};
const template = { sessions: [{ id: 'A' }, { id: 'B' }] };

const view = (o: ProgramOverrides) =>
  applyOverrides(B, o).map((s) => {
    const rule = effectiveRule(s, 'strength');
    return `${s.source}:${s.exerciseId}×${String(rule?.sets)}`;
  });

describe('applyOverrides', () => {
  it('no edits: the template as it is', () => {
    expect(view(emptyOverrides())).toEqual([
      'template:dip×3',
      'template:calf-raise×3',
      'template:gripper×3',
    ]);
  });

  it('a replaced exercise keeps the slot and its rule', () => {
    const [dips] = applyOverrides(B, {
      slots: { 'b-dips': { exerciseId: 'machine-dip' } },
      added: [],
    });
    expect(dips).toMatchObject({ id: 'b-dips', exerciseId: 'machine-dip', role: 'main' });
    expect(effectiveRule(dips!, 'strength')).toEqual(wave);
  });

  it('4 sets instead of 3: in the rule, reps and percent as the rule says', () => {
    const o = { slots: { 'b-dips': { sets: 4 } }, added: [] };
    const [dips] = applyOverrides(B, o);
    const rule = effectiveRule(dips!, 'strength')!;
    expect(rule.sets).toBe(4);
    const plan = planExercise(
      rule as OneRepMaxRule,
      { block: 0, week: 0 },
      {
        oneRepMax: 150,
        exercise: { bodyweightLoaded: false },
      },
    );
    expect(plan).toMatchObject({ sets: 4, repsMin: 6, repsMax: 8 });
  });

  it('a hidden slot is left out', () => {
    expect(view({ slots: { 'b-gripper': { hidden: true } }, added: [] })).toEqual([
      'template:dip×3',
      'template:calf-raise×3',
    ]);
  });

  it('an own slot: an accessory with a free rule, no load', () => {
    const o: ProgramOverrides = {
      slots: {},
      added: [{ id: 'x1', sessionId: 'B', exerciseId: 'push-up', sets: 3, position: 3 }],
    };
    const slots = applyOverrides(B, o);
    expect(slots.at(-1)).toMatchObject({ source: 'added', id: 'x1', role: 'accessory' });
    const rule = effectiveRule(slots.at(-1)!, 'strength')!;
    expect(rule).toEqual({ type: 'free', sets: 3 });
    expect(
      planExercise(
        rule as FreeRule,
        { block: 0, week: 0 },
        { oneRepMax: 1, exercise: { bodyweightLoaded: false } },
      ),
    ).toEqual({
      sets: 3,
      repsMin: null,
      repsMax: null,
      deload: false,
      load: null,
    });
    // Another session's own slot is not here.
    expect(
      applyOverrides(B, { slots: {}, added: [{ ...o.added[0]!, sessionId: 'A' }] }),
    ).toHaveLength(3);
  });

  it('the order follows the positions; an own slot put in a place comes before the template one', () => {
    const o: ProgramOverrides = {
      slots: {
        'b-gripper': { position: 0 },
        'b-dips': { position: 1 },
        'b-calves': { position: 2 },
      },
      added: [{ id: 'x1', sessionId: 'B', exerciseId: 'push-up', sets: 3, position: 1 }],
    };
    expect(applyOverrides(B, o).map((s) => s.id)).toEqual([
      'b-gripper',
      'x1',
      'b-dips',
      'b-calves',
    ]);
  });

  it('all at once', () => {
    const o: ProgramOverrides = {
      slots: {
        'b-dips': { exerciseId: 'machine-dip', position: 1 },
        'b-calves': { sets: 4, position: 0 },
        'b-gripper': { hidden: true },
      },
      added: [{ id: 'x1', sessionId: 'B', exerciseId: 'push-up', sets: 2, position: 2 }],
    };
    expect(view(o)).toEqual(['template:calf-raise×4', 'template:machine-dip×3', 'added:push-up×2']);
  });

  it('an edit to a slot the author removed is ignored', () => {
    const o = { slots: { gone: { exerciseId: 'machine-dip', sets: 5 } }, added: [] };
    expect(view(o)).toEqual(view(emptyOverrides()));
  });
});

describe('validateOverrides', () => {
  it('accepts a valid version', () => {
    const o: ProgramOverrides = {
      slots: { 'b-dips': { exerciseId: 'machine-dip', sets: 4, hidden: true, position: 0 } },
      added: [{ id: 'x1', sessionId: 'B', exerciseId: 'push-up', sets: 10, position: 3 }],
    };
    expect(validateOverrides(o, template)).toEqual([]);
    expect(validateOverrides(emptyOverrides(), template)).toEqual([]);
  });

  it('sets 1–10, an exercise, a place ≥ 0, a session of the template', () => {
    const o = {
      slots: {
        a: { sets: 0 },
        b: { sets: 11, exerciseId: '', position: -1, hidden: false },
        c: 'x',
      },
      added: [
        { id: 'x1', sessionId: 'Z', exerciseId: 'push-up', sets: 3, position: 0 },
        { id: 'x1', sessionId: 'B', exerciseId: '', sets: 1.5, position: 0.5 },
      ],
    };
    expect(validateOverrides(o, template)).toEqual([
      'slots.a.sets:sets_out_of_range',
      'slots.b.exerciseId:empty',
      'slots.b.sets:sets_out_of_range',
      'slots.b.hidden:invalid',
      'slots.b.position:position_out_of_range',
      'slots.c:not_an_object',
      'added.0.sessionId:unknown_session',
      'added.1.id:duplicate',
      'added.1.exerciseId:empty',
      'added.1.sets:sets_out_of_range',
      'added.1.position:position_out_of_range',
    ]);
    expect(validateOverrides(null, template)).toEqual([':not_an_object']);
    expect(validateOverrides({ slots: {} }, template)).toEqual([':not_an_object']);
  });
});

/** The plan of B as diffWorkout gets it: the effective slots with this week's sets. */
const planOf = (o: ProgramOverrides, deload = false): PlannedSlotRef[] =>
  applyOverrides(B, o).map((s) => ({
    id: s.id,
    source: s.source,
    exerciseId: s.exerciseId,
    sets: effectiveRule(s, 'strength')!.sets,
    deload,
  }));
const newId = (i: number) => `w1-${String(i)}`;

describe('diffWorkout → mergeOverrides → applyOverrides', () => {
  it('dips replaced, +1 set of calves, gripper left out, push-ups added: exactly that next time', () => {
    const logged = [
      { slotId: 'b-dips', exerciseId: 'machine-dip', sets: 3 },
      { slotId: 'b-calves', exerciseId: 'calf-raise', sets: 4 },
      { slotId: null, exerciseId: 'push-up', sets: 3 },
    ];
    const changes = diffWorkout({ id: 'B', slots: planOf(emptyOverrides()) }, logged, newId);
    expect(changes).toEqual([
      { kind: 'replace', slotId: 'b-dips', exerciseId: 'machine-dip' },
      { kind: 'sets', slotId: 'b-calves', sets: 4 },
      { kind: 'hide', slotId: 'b-gripper' },
      { kind: 'add', id: 'w1-2', sessionId: 'B', exerciseId: 'push-up', sets: 3, position: 2 },
    ]);
    const next = mergeOverrides(emptyOverrides(), changes);
    expect(view(next)).toEqual([
      'template:machine-dip×3',
      'template:calf-raise×4',
      'added:push-up×3',
    ]);
    // Doing it the same way next time is no change any more.
    const again = logged.map((l, i) => (i === 2 ? { ...l, slotId: 'w1-2' } : l));
    expect(diffWorkout({ id: 'B', slots: planOf(next) }, again, newId)).toEqual([]);
  });

  it('weight and reps are not changes: the same exercises and sets give none', () => {
    const logged = planOf(emptyOverrides()).map((s) => ({
      slotId: s.id,
      exerciseId: s.exerciseId,
      sets: s.sets,
    }));
    expect(diffWorkout({ id: 'B', slots: planOf(emptyOverrides()) }, logged, newId)).toEqual([]);
  });

  it('another order is one change; remembered, the next plan has it', () => {
    const logged = [
      { slotId: 'b-calves', exerciseId: 'calf-raise', sets: 3 },
      { slotId: null, exerciseId: 'push-up', sets: 2 },
      { slotId: 'b-dips', exerciseId: 'dip', sets: 3 },
      { slotId: 'b-gripper', exerciseId: 'gripper', sets: 3 },
    ];
    const changes = diffWorkout({ id: 'B', slots: planOf(emptyOverrides()) }, logged, newId);
    expect(changes.map((c) => c.kind)).toEqual(['add', 'reorder']);
    expect(changes.at(-1)).toEqual({
      kind: 'reorder',
      sessionId: 'B',
      order: ['b-calves', 'w1-1', 'b-dips', 'b-gripper'],
      newIds: ['w1-1'],
    });
    const both = mergeOverrides(emptyOverrides(), changes);
    expect(applyOverrides(B, both).map((s) => s.exerciseId)).toEqual([
      'calf-raise',
      'push-up',
      'dip',
      'gripper',
    ]);
    // Only the order remembered: the push-ups are not kept, and no edit is made for them.
    const order = mergeOverrides(emptyOverrides(), [changes.at(-1)!]);
    expect(Object.keys(order.slots).sort()).toEqual(['b-calves', 'b-dips', 'b-gripper']);
    expect(applyOverrides(B, order).map((s) => s.exerciseId)).toEqual([
      'calf-raise',
      'dip',
      'gripper',
    ]);
  });

  it('other sets in a deload week are not a change to keep', () => {
    const logged = planOf(emptyOverrides(), true).map((s) => ({
      slotId: s.id,
      exerciseId: s.exerciseId,
      sets: 2,
    }));
    expect(diffWorkout({ id: 'B', slots: planOf(emptyOverrides(), true) }, logged, newId)).toEqual(
      [],
    );
  });

  it('a change to an own slot edits it; leaving it out removes it', () => {
    const own: ProgramOverrides = {
      slots: {},
      added: [{ id: 'x1', sessionId: 'B', exerciseId: 'push-up', sets: 3, position: 3 }],
    };
    const replaced = mergeOverrides(own, [
      { kind: 'replace', slotId: 'x1', exerciseId: 'diamond-push-up' },
      { kind: 'sets', slotId: 'x1', sets: 4 },
    ]);
    expect(replaced.added).toEqual([{ ...own.added[0], exerciseId: 'diamond-push-up', sets: 4 }]);
    expect(replaced.slots).toEqual({});
    expect(mergeOverrides(own, [{ kind: 'hide', slotId: 'x1' }]).added).toEqual([]);
  });

  it('merging the same changes twice gives the same version; the input is not changed', () => {
    const changes = diffWorkout(
      { id: 'B', slots: planOf(emptyOverrides()) },
      [
        { slotId: 'b-calves', exerciseId: 'calf-raise', sets: 4 },
        { slotId: 'b-dips', exerciseId: 'machine-dip', sets: 3 },
        { slotId: null, exerciseId: 'push-up', sets: 3 },
      ],
      newId,
    );
    const start = emptyOverrides();
    const once = mergeOverrides(start, changes);
    expect(mergeOverrides(once, changes)).toEqual(once);
    expect(start).toEqual(emptyOverrides());
  });
});

describe('resetOverrides', () => {
  const o: ProgramOverrides = {
    slots: { 'b-dips': { exerciseId: 'machine-dip' }, 'b-gripper': { hidden: true } },
    added: [{ id: 'x1', sessionId: 'B', exerciseId: 'push-up', sets: 3, position: 3 }],
  };

  it('one slot back as the author has it, the other edits stay', () => {
    expect(resetOverrides(o, ['b-dips'])).toEqual({
      slots: { 'b-gripper': { hidden: true } },
      added: o.added,
    });
    expect(resetOverrides(o, ['x1']).added).toEqual([]);
  });

  it('everything back', () => {
    expect(resetOverrides(o)).toEqual(emptyOverrides());
  });
});
