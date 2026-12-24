import { parseRuleError, publishBlockers } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../../shared/kernel/index.js';
import {
  InvalidProgramError,
  ProgramInUseError,
  ProgramNotFoundError,
} from '../../domain/errors.js';
import {
  EXERCISE_REPOSITORY,
  PROGRAM_REPOSITORY,
  type ExerciseRepository,
  type ProgramRepository,
} from '../../domain/ports.js';
import {
  completeDraft,
  validateProgramDraft,
  type ProgramDraft,
  type ProgramDraftInput,
} from '../../domain/program-draft.js';
import type { Program } from '../../domain/program.js';
import { draftExerciseIds, toAdminProgram, type AdminProgramView } from './admin-views.js';

/** Author and base programmes with their active users. */
@Injectable()
export class ListAdminPrograms {
  constructor(@Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository) {}

  async execute(): Promise<AdminProgramView[]> {
    const list = await this.programs.listShared();
    const active = await this.programs.activeUsers(list.map((p) => p.id));
    return list.map((p) => toAdminProgram(p, active.get(p.id) ?? 0));
  }
}

@Injectable()
export class GetAdminProgram {
  constructor(@Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository) {}

  async execute(id: Id): Promise<AdminProgramView> {
    const program = await this.programs.findShared(id);
    if (!program) throw new ProgramNotFoundError();
    const active = await this.programs.activeUsers([id]);
    return toAdminProgram(program, active.get(id) ?? 0);
  }
}

/** Shared by create and replace: the draft against the catalogue and the programme's own rows. */
async function check(
  draft: ProgramDraft,
  exercises: ExerciseRepository,
  programs: ProgramRepository,
  current: Program | null,
): Promise<void> {
  const errors = validateProgramDraft(draft, {
    exerciseIds: await exercises.existing(draftExerciseIds(draft)),
    sessionIds: new Set(current?.sessions.map((s) => s.id)),
    slotIds: new Set(current?.sessions.flatMap((s) => s.exercises.map((e) => e.id))),
  });
  if (await programs.slugTaken(draft.slug, current?.id))
    errors.push({ path: 'slug', code: 'taken' });
  if (errors.length) throw new InvalidProgramError(errors);
}

@Injectable()
export class CreateProgram {
  constructor(
    @Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository,
    @Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository,
    private readonly get: GetAdminProgram,
  ) {}

  /** Without a progression every variant gets 'none'. */
  async execute(input: ProgramDraftInput): Promise<AdminProgramView> {
    const draft = completeDraft(input, null);
    await check(draft, this.exercises, this.programs, null);
    return this.get.execute(await this.programs.create(draft));
  }
}

/**
 * Replaces the whole template. Users running it get the new plan from their next session on —
 * plans are computed from the template every time.
 */
@Injectable()
export class ReplaceProgram {
  constructor(
    @Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository,
    @Inject(EXERCISE_REPOSITORY) private readonly exercises: ExerciseRepository,
    private readonly get: GetAdminProgram,
  ) {}

  /** Without a progression the current methods stay (new variants get 'none'). */
  async execute(
    id: Id,
    input: ProgramDraftInput,
    expectedUpdatedAt?: Date,
  ): Promise<AdminProgramView> {
    const current = await this.programs.findShared(id);
    if (!current) throw new ProgramNotFoundError();
    const draft = completeDraft(input, current);
    await check(draft, this.exercises, this.programs, current);
    await this.programs.replace(id, draft, expectedUpdatedAt);
    return this.get.execute(id);
  }
}

/**
 * "Опубликовать" / "Снять" (task 033): in the catalogue for everyone, or back to a draft only the
 * admin sees. Publishing needs what the pick reads — a goal, a level and the days.
 */
@Injectable()
export class SetProgramPublished {
  constructor(
    @Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository,
    private readonly get: GetAdminProgram,
  ) {}

  async execute(id: Id, published: boolean): Promise<AdminProgramView> {
    const current = await this.programs.findShared(id);
    if (!current) throw new ProgramNotFoundError();
    if (published) {
      const errors = publishBlockers(current).map(parseRuleError);
      if (errors.length) throw new InvalidProgramError(errors);
    }
    await this.programs.setPublished(id, published);
    return this.get.execute(id);
  }
}

/** Refused while anyone runs it or has run it: their programme history points at the template. */
@Injectable()
export class DeleteProgram {
  constructor(@Inject(PROGRAM_REPOSITORY) private readonly programs: ProgramRepository) {}

  async execute(id: Id): Promise<void> {
    if (!(await this.programs.findShared(id))) throw new ProgramNotFoundError();
    const usage = await this.programs.usage(id);
    if (usage.users > 0) throw new ProgramInUseError(usage);
    await this.programs.delete(id);
  }
}
