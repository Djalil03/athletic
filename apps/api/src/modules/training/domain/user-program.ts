import type { CyclePosition } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';
import type { ProgramTemplate } from './catalog-reader.port.js';
import { ProgramHasNoSessionsError, ProgramNotFoundError, UnknownVariantError } from './errors.js';

export type UserProgramStatus = 'active' | 'finished' | 'abandoned';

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
  /** Index of the next session inside the week. */
  nextSessionPosition: number;
  /** Chosen exercise per "of choice" slot: sessionExerciseId → exerciseId. */
  choices: Record<Id, Id>;
  status: UserProgramStatus;
}

export type NewUserProgram = Pick<
  UserProgramState,
  'userId' | 'programId' | 'variant' | 'startedOn' | 'choices'
>;

/**
 * A programme a user runs: where they are in the cycle and what they chose.
 * The template (sessions, weeks, blocks) belongs to the catalogue and is passed in.
 */
export class UserProgram {
  private constructor(private state: UserProgramState) {}

  static restore(state: UserProgramState): UserProgram {
    return new UserProgram({ ...state, choices: { ...state.choices } });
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
  get nextSessionPosition(): number {
    return this.state.nextSessionPosition;
  }

  snapshot(): UserProgramState {
    return { ...this.state, choices: { ...this.state.choices } };
  }

  /** The exercise the user does in a slot: their choice, else the slot's default. */
  exerciseFor(slot: { id: Id; exerciseId: Id }): Id {
    return this.state.choices[slot.id] ?? slot.exerciseId;
  }

  currentSession<S>(template: { sessions: readonly S[] }): S {
    const { sessions } = template;
    if (sessions.length === 0) throw new ProgramHasNoSessionsError();
    return sessions[this.state.nextSessionPosition % sessions.length];
  }

  /** Next session → next week → next block → finished. */
  advance(template: Pick<ProgramTemplate, 'sessions' | 'weeksPerBlock' | 'blocks'>): void {
    const sessionsPerWeek = Math.max(1, template.sessions.length);
    const s = this.state;
    s.nextSessionPosition += 1;
    if (s.nextSessionPosition >= sessionsPerWeek) {
      s.nextSessionPosition = 0;
      s.week += 1;
      if (s.week >= template.weeksPerBlock) {
        s.week = 0;
        s.block += 1;
        if (s.block >= template.blocks) s.status = 'finished';
      }
    }
  }

  abandon(): void {
    this.state.status = 'abandoned';
  }
}
