import {
  applyOverrides,
  mergeOverrides,
  resetOverrides,
  weekStatus,
  type CyclePosition,
  type EffectiveSlot,
  type ProgramOverrides,
  type WeekStatus,
  type WorkoutChange,
} from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { ProgramTemplate, TemplateSession, TemplateSlot } from './catalog-reader.port.js';
import { ProgramNotFoundError, UnknownVariantError } from './errors.js';

/** library: the row that runs «мои тренировки» on their own and keeps their weights (task 037). */
export type UserProgramStatus = 'active' | 'finished' | 'abandoned' | 'library';

export interface UserProgramState {
  id: Id;
  userId: Id;
  programId: Id;
  variant: string;
  startedOn: string;
  /** 0-based block (mesocycle). */
  block: number;
  /** 0-based week inside the block. */
  week: number;
  /** No longer decides anything (task 015: the week is any order); reset when a week closes. */
  nextSessionPosition: number;
  /** Local date of the current week's first workout; null before it. */
  weekStartedOn: string | null;
  /** The athlete's own version of the programme: edits by slot id and own slots (task 017). */
  overrides: ProgramOverrides;
  status: UserProgramStatus;
}

export type NewUserProgram = Pick<
  UserProgramState,
  'userId' | 'programId' | 'variant' | 'startedOn' | 'overrides'
>;

/** What is known about the current week besides the template: what was done and skipped. */
export interface WeekFacts {
  done: readonly Id[];
  skipped: readonly Id[];
}

/**
 * A programme a user runs: where they are in the cycle and what they chose.
 * The template (sessions, weeks, blocks) belongs to the catalogue and is passed in.
 */
export class UserProgram {
  private constructor(private state: UserProgramState) {}

  static restore(state: UserProgramState): UserProgram {
    return new UserProgram({ ...state, overrides: structuredClone(state.overrides) });
  }

  /**
   * A programme can be started when the user may see it (shared, or their own) and it has the
   * requested variant.
   */
  static assertStartable(
    template: Pick<ProgramTemplate, 'ownerId' | 'variants'> | null,
    userId: Id,
    variant: string,
  ): void {
    if (!template || (template.ownerId && template.ownerId !== userId))
      throw new ProgramNotFoundError();
    if (!template.variants.includes(variant)) throw new UnknownVariantError();
  }

  get id(): Id {
    return this.state.id;
  }
  get userId(): Id {
    return this.state.userId;
  }
  get programId(): Id {
    return this.state.programId;
  }
  get variant(): string {
    return this.state.variant;
  }
  get startedOn(): string {
    return this.state.startedOn;
  }
  get status(): UserProgramStatus {
    return this.state.status;
  }
  get isActive(): boolean {
    return this.state.status === 'active';
  }
  get position(): CyclePosition {
    return { block: this.state.block, week: this.state.week };
  }
  get weekStartedOn(): string | null {
    return this.state.weekStartedOn;
  }

  snapshot(): UserProgramState {
    return { ...this.state, overrides: structuredClone(this.state.overrides) };
  }

  get overrides(): ProgramOverrides {
    return structuredClone(this.state.overrides);
  }

  /** The exercise the user does in a slot: their version's, else the slot's default. */
  exerciseFor(slot: { id: Id; exerciseId: Id }): Id {
    return this.state.overrides.slots[slot.id]?.exerciseId ?? slot.exerciseId;
  }

  /** A session as the athlete does it: their version on top of the author's (core applyOverrides). */
  slotsOf(session: TemplateSession): EffectiveSlot<TemplateSlot>[] {
    return applyOverrides(session, this.state.overrides);
  }

  /** Remembers changes of a workout in their version (P1); the next sessions follow it. */
  remember(changes: readonly WorkoutChange[]): void {
    this.state.overrides = mergeOverrides(this.state.overrides, changes);
  }

  /**
   * Edits of their version that still apply: template slots with an edit and own slots of
   * sessions the template still has (an edit to a slot the author removed is gone, P2).
   */
  editedSlots(template: Pick<ProgramTemplate, 'sessions'>): Id[] {
    const slots = new Set(template.sessions.flatMap((s) => s.exercises.map((e) => e.id)));
    const sessions = new Set(template.sessions.map((s) => s.id));
    const o = this.state.overrides;
    return [
      ...Object.entries(o.slots)
        .filter(([id, edit]) => slots.has(id) && Object.keys(edit).length > 0)
        .map(([id]) => id),
      ...o.added.filter((a) => sessions.has(a.sessionId)).map((a) => a.id),
    ];
  }

  /** Back to the author's version for these slots (all of them without a list). */
  resetToAuthor(slotIds?: readonly Id[]): void {
    this.state.overrides = resetOverrides(this.state.overrides, slotIds);
  }

  /** A session of the template by id; null when there is none. */
  session<S extends { id: Id }>(template: { sessions: readonly S[] }, sessionId: Id): S | null {
    return template.sessions.find((s) => s.id === sessionId) ?? null;
  }

  /**
   * The current week (SPEC notebook N1): every session of the template done, skipped or to do,
   * the first to do as a hint, and whether it has dragged on (`today` against its first workout).
   */
  week(template: { sessions: readonly { id: Id }[] }, facts: WeekFacts, today: string): WeekStatus {
    return weekStatus({
      sessions: template.sessions.map((s) => s.id),
      done: facts.done,
      skipped: facts.skipped,
      firstWorkoutOn: this.state.weekStartedOn,
      today,
    });
  }

  /** The week's first workout starts its clock (for "the week has dragged on"). */
  startWeek(on: string): void {
    this.state.weekStartedOn ??= on;
  }

  /** The week's first workout as it is now (one was deleted, task 018); null without any. */
  restartWeek(firstOn: string | null): void {
    this.state.weekStartedOn = firstOn;
  }

  /**
   * Every session of the week done or skipped (N2): next week → next block → finished.
   * Whether it is time to close is the week's (`week(...).complete`), not this method's.
   */
  closeWeek(template: Pick<ProgramTemplate, 'weeksPerBlock' | 'blocks'>): void {
    const s = this.state;
    s.nextSessionPosition = 0;
    s.weekStartedOn = null;
    s.week += 1;
    if (s.week >= template.weeksPerBlock) {
      s.week = 0;
      s.block += 1;
      // An endless programme (one's own, task 037) never finishes.
      if (template.blocks !== null && s.block >= template.blocks) s.status = 'finished';
    }
  }

  /** The week just before the current one (null at the very start). */
  previousWeek(template: Pick<ProgramTemplate, 'weeksPerBlock'>): CyclePosition | null {
    const { block, week } = this.state;
    if (week > 0) return { block, week: week - 1 };
    if (block > 0) return { block: block - 1, week: template.weeksPerBlock - 1 };
    return null;
  }

  abandon(): void {
    this.state.status = 'abandoned';
  }
}
