import {
  bestOneRepMax,
  estimateOneRepMax,
  evaluateSession,
  nextOneRepMax,
  planExercise,
  totalLoadOf,
  type Locale,
  type PlannedExercise,
  type ProgressionRule,
} from '@athletic/core';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { pickTranslation } from '../shared/kernel/index.js';
import { CatalogReaderService as CatalogService } from '../modules/catalog/index.js';
import type { Db } from '../shared/db/client.js';
import { DB } from '../shared/db/db.module.js';
import {
  bodyMetrics,
  oneRepMaxes,
  programs,
  programSessions,
  sessionExercises,
  setLogs,
  userPrograms,
  workouts,
} from '../shared/db/schema.js';
import type {
  ExerciseResultDto,
  LogWorkoutDto,
  OneRepMaxDto,
  OneRepMaxInputDto,
  PlannedExerciseDto,
  StartProgramDto,
  TodayDto,
  UserProgramDto,
  WorkoutResultDto,
} from './training.dto.js';

type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type DbOrTx = Db | Tx;
type UserProgramRow = typeof userPrograms.$inferSelect;
type ProgramRow = typeof programs.$inferSelect;

const today = () => new Date().toISOString().slice(0, 10);
const round1 = (n: number) => Math.round(n * 10) / 10;

@Injectable()
export class TrainingService {
  constructor(
    @Inject(DB) private readonly db: Db,
    private readonly catalog: CatalogService,
  ) {}

  // -------------------------------------------------------------------------
  // Body metrics & 1RM
  // -------------------------------------------------------------------------

  async addBodyMetric(userId: string, weightKg: number, measuredOn = today()): Promise<void> {
    await this.db.insert(bodyMetrics).values({ userId, weightKg, measuredOn });
  }

  async latestBodyweight(userId: string, db: DbOrTx = this.db): Promise<number | null> {
    const row = await db.query.bodyMetrics.findFirst({
      where: eq(bodyMetrics.userId, userId),
      orderBy: [desc(bodyMetrics.measuredOn), desc(bodyMetrics.createdAt)],
    });
    return row?.weightKg ?? null;
  }

  async listOneRepMaxes(userId: string): Promise<OneRepMaxDto[]> {
    const rows = await this.db.query.oneRepMaxes.findMany({
      where: eq(oneRepMaxes.userId, userId),
    });
    return rows.map((r) => ({
      exerciseId: r.exerciseId,
      value: r.value,
      updatedAt: r.updatedAt.toISOString(),
    }));
  }

  /** Estimate 1RM from a recent hard set (weight × reps), no max attempt needed. */
  async setOneRepMaxes(
    userId: string,
    inputs: OneRepMaxInputDto[],
    db: DbOrTx = this.db,
  ): Promise<void> {
    if (inputs.length === 0) return;
    const profiles = await this.catalog.exercisesByIds(
      inputs.map((i) => i.exerciseId),
      'ru',
    );
    const bodyweight = await this.latestBodyweight(userId, db);

    for (const input of inputs) {
      const exercise = profiles.get(input.exerciseId);
      if (!exercise) throw new BadRequestException(`unknown_exercise:${input.exerciseId}`);
      if (input.set.reps < 1 || input.set.reps > 20)
        throw new BadRequestException('reps_out_of_range');
      if (exercise.bodyweightLoaded && bodyweight === null)
        throw new BadRequestException('bodyweight_required');

      const total = totalLoadOf(exercise, input.set.load, bodyweight ?? undefined);
      await this.upsertOneRepMax(
        db,
        userId,
        input.exerciseId,
        estimateOneRepMax(total, input.set.reps),
      );
    }
  }

  // -------------------------------------------------------------------------
  // Programmes
  // -------------------------------------------------------------------------

  async startProgram(
    userId: string,
    dto: StartProgramDto,
    locale: Locale,
  ): Promise<UserProgramDto> {
    const program = await this.db.query.programs.findFirst({
      where: eq(programs.id, dto.programId),
    });
    if (!program || (program.ownerId && program.ownerId !== userId))
      throw new NotFoundException('program_not_found');
    if (!program.variants.includes(dto.variant)) throw new BadRequestException('unknown_variant');

    const id = await this.db.transaction(async (tx) => {
      if (dto.bodyweightKg) {
        await tx
          .insert(bodyMetrics)
          .values({ userId, weightKg: dto.bodyweightKg, measuredOn: today() });
      }
      await tx
        .update(userPrograms)
        .set({ status: 'abandoned' })
        .where(and(eq(userPrograms.userId, userId), eq(userPrograms.status, 'active')));
      const [row] = await tx
        .insert(userPrograms)
        .values({
          userId,
          programId: program.id,
          variant: dto.variant,
          startedOn: today(),
          choices: dto.choices ?? {},
        })
        .returning({ id: userPrograms.id });
      await this.setOneRepMaxes(userId, dto.oneRepMaxes ?? [], tx);
      return row.id;
    });
    return this.getUserProgram(userId, id, locale);
  }

  async activeProgram(userId: string, locale: Locale): Promise<UserProgramDto | null> {
    const row = await this.findActive(userId);
    return row ? this.getUserProgram(userId, row.id, locale) : null;
  }

  async getUserProgram(userId: string, id: string, locale: Locale): Promise<UserProgramDto> {
    const row = await this.db.query.userPrograms.findFirst({
      where: and(eq(userPrograms.id, id), eq(userPrograms.userId, userId)),
    });
    if (!row) throw new NotFoundException('user_program_not_found');
    const program = await this.db.query.programs.findFirst({
      where: eq(programs.id, row.programId),
      with: { translations: true },
    });
    return toUserProgramDto(
      row,
      program!,
      pickTranslation(program!.translations, locale)?.name ?? program!.slug,
    );
  }

  // -------------------------------------------------------------------------
  // Today's session
  // -------------------------------------------------------------------------

  async today(userId: string, locale: Locale): Promise<TodayDto | null> {
    const up = await this.findActive(userId);
    if (!up) return null;
    return this.buildPlan(userId, up, locale);
  }

  private async buildPlan(
    userId: string,
    up: UserProgramRow,
    locale: Locale,
    db: DbOrTx = this.db,
  ): Promise<TodayDto> {
    const program = await db.query.programs.findFirst({
      where: eq(programs.id, up.programId),
      with: {
        translations: true,
        sessions: {
          orderBy: asc(programSessions.position),
          with: { translations: true, exercises: { orderBy: asc(sessionExercises.position) } },
        },
      },
    });
    if (!program || program.sessions.length === 0)
      throw new NotFoundException('program_has_no_sessions');

    const session = program.sessions[up.nextSessionPosition % program.sessions.length];
    const exerciseIds = session.exercises.flatMap((e) => [e.exerciseId, ...e.alternativeIds]);
    const [byId, maxes, bodyweight] = await Promise.all([
      this.catalog.exercisesByIds(exerciseIds, locale),
      this.oneRepMaxMap(userId, exerciseIds, db),
      this.latestBodyweight(userId, db),
    ]);

    const position = { block: up.currentBlock, week: up.currentWeek };
    const planned: PlannedExerciseDto[] = session.exercises.map((se) => {
      const exerciseId = up.choices[se.id] ?? se.exerciseId;
      const exercise = byId.get(exerciseId) ?? byId.get(se.exerciseId)!;
      const rule = se.rules[up.variant] ?? Object.values(se.rules)[0];
      if (!rule) throw new NotFoundException(`no_rule:${se.id}`);
      const oneRepMax = maxes.get(exercise.id) ?? null;
      const canPlan = oneRepMax !== null && (!exercise.bodyweightLoaded || bodyweight !== null);

      const plan: PlannedExercise | null = canPlan
        ? planExercise(rule, position, { oneRepMax, exercise, bodyweight: bodyweight ?? undefined })
        : null;
      const shape = plan ?? planShape(rule, position);

      return {
        sessionExerciseId: se.id,
        exercise,
        alternatives: se.alternativeIds.map((id) => byId.get(id)).filter((x) => x !== undefined),
        role: se.role,
        groupId: se.groupId,
        modifiers: se.modifiers ?? null,
        sets: shape.sets,
        repsMin: shape.repsMin,
        repsMax: shape.repsMax,
        deload: shape.deload,
        needsOneRepMax: plan === null,
        prescribedLoad: plan?.load.prescribedLoad ?? null,
        totalLoad: plan?.load.totalLoad ?? null,
        percent: plan?.load.percent ?? null,
        belowBodyweight: plan?.load.belowBodyweight ?? false,
        oneRepMax,
      };
    });

    const programName = pickTranslation(program.translations, locale)?.name ?? program.slug;
    return {
      userProgram: toUserProgramDto(up, program, programName),
      sessionId: session.id,
      sessionKey: session.key,
      sessionName: pickTranslation(session.translations, locale)?.name ?? session.key,
      deloadWeek: planned.length > 0 && planned.every((p) => p.deload),
      bodyweightKg: bodyweight,
      exercises: planned,
    };
  }

  // -------------------------------------------------------------------------
  // Logging a workout
  // -------------------------------------------------------------------------

  async logWorkout(userId: string, dto: LogWorkoutDto, locale: Locale): Promise<WorkoutResultDto> {
    const up = await this.db.query.userPrograms.findFirst({
      where: and(eq(userPrograms.id, dto.userProgramId), eq(userPrograms.userId, userId)),
    });
    if (!up || up.status !== 'active') throw new NotFoundException('user_program_not_found');

    return this.db.transaction(async (tx) => {
      if (dto.bodyweightKg) {
        await tx
          .insert(bodyMetrics)
          .values({ userId, weightKg: dto.bodyweightKg, measuredOn: dto.performedOn ?? today() });
      }
      // The plan is recomputed server-side: the client never decides the weights.
      const plan = await this.buildPlan(userId, up, locale, tx);
      if (plan.sessionId !== dto.sessionId)
        throw new BadRequestException('not_the_current_session');
      const bodyweight = plan.bodyweightKg;

      const [workout] = await tx
        .insert(workouts)
        .values({
          userId,
          userProgramId: up.id,
          sessionId: dto.sessionId,
          performedOn: dto.performedOn ?? today(),
          readiness: dto.readiness,
          block: up.currentBlock,
          week: up.currentWeek,
          bodyweightKg: bodyweight,
          notes: dto.notes,
        })
        .returning({ id: workouts.id });

      const results: ExerciseResultDto[] = [];
      for (const logged of dto.exercises) {
        const planned = plan.exercises.find(
          (p) => p.sessionExerciseId === logged.sessionExerciseId,
        );
        if (!planned)
          throw new BadRequestException(`unknown_session_exercise:${logged.sessionExerciseId}`);
        const allowed = [planned.exercise.id, ...planned.alternatives.map((a) => a.id)];
        if (!allowed.includes(logged.exerciseId))
          throw new BadRequestException('exercise_not_allowed_here');
        const exercise =
          planned.exercise.id === logged.exerciseId
            ? planned.exercise
            : planned.alternatives.find((a) => a.id === logged.exerciseId)!;
        if (exercise.bodyweightLoaded && bodyweight === null)
          throw new BadRequestException('bodyweight_required');

        const performed = logged.sets.map((s) => ({
          load: totalLoadOf(exercise, s.load, bodyweight ?? undefined),
          reps: s.reps,
        }));
        if (logged.sets.length) {
          await tx.insert(setLogs).values(
            logged.sets.map((s, i) => ({
              workoutId: workout.id,
              exerciseId: exercise.id,
              setIndex: i,
              load: s.load,
              totalLoad: performed[i].load,
              reps: s.reps,
              plannedLoad: planned.exercise.id === exercise.id ? planned.prescribedLoad : null,
              plannedRepsMin: planned.repsMin,
            })),
          );
        }

        const current =
          (await this.oneRepMaxMap(userId, [exercise.id], tx)).get(exercise.id) ?? null;
        const swapped = exercise.id !== planned.exercise.id;
        if (current === null || planned.needsOneRepMax || swapped) {
          // No 1RM yet: the performed sets define it ("see what the person can do").
          // Swapped to an exercise that already has a 1RM: the plan was for another lift, keep it.
          const shown = round1(bestOneRepMax(performed));
          const after = (current === null || planned.needsOneRepMax) && shown > 0 ? shown : current;
          if (after !== null && after !== current)
            await this.upsertOneRepMax(tx, userId, exercise.id, after);
          results.push({
            exerciseId: exercise.id,
            outcome: 'firstSession',
            missedReps: 0,
            oneRepMaxBefore: current,
            oneRepMaxAfter: after,
          });
          continue;
        }

        const evaluation = evaluateSession(
          planned,
          logged.sets.map((s) => s.reps),
        );
        const after = round1(
          nextOneRepMax(current, evaluation, performed, { deload: planned.deload }),
        );
        if (after !== current) await this.upsertOneRepMax(tx, userId, exercise.id, after);
        results.push({
          exerciseId: exercise.id,
          outcome: evaluation.outcome,
          missedReps: evaluation.missedReps,
          oneRepMaxBefore: current,
          oneRepMaxAfter: after,
        });
      }

      const next = await this.advance(tx, up);
      const program = await tx.query.programs.findFirst({
        where: eq(programs.id, up.programId),
        with: { translations: true },
      });
      return {
        workoutId: workout.id,
        results,
        userProgram: toUserProgramDto(
          next,
          program!,
          pickTranslation(program!.translations, locale)?.name ?? program!.slug,
        ),
      };
    });
  }

  /** Next session → next week → next block → finished. */
  private async advance(tx: Tx, up: UserProgramRow): Promise<UserProgramRow> {
    const program = await tx.query.programs.findFirst({
      where: eq(programs.id, up.programId),
      with: { sessions: { columns: { id: true } } },
    });
    const sessionsPerWeek = Math.max(1, program!.sessions.length);
    let { nextSessionPosition, currentWeek, currentBlock } = up;
    let status = up.status;

    nextSessionPosition += 1;
    if (nextSessionPosition >= sessionsPerWeek) {
      nextSessionPosition = 0;
      currentWeek += 1;
      if (currentWeek >= program!.weeksPerBlock) {
        currentWeek = 0;
        currentBlock += 1;
        if (currentBlock >= program!.blocks) status = 'finished';
      }
    }
    const [row] = await tx
      .update(userPrograms)
      .set({ nextSessionPosition, currentWeek, currentBlock, status })
      .where(eq(userPrograms.id, up.id))
      .returning();
    return row;
  }

  // -------------------------------------------------------------------------

  private findActive(userId: string) {
    return this.db.query.userPrograms.findFirst({
      where: and(eq(userPrograms.userId, userId), eq(userPrograms.status, 'active')),
      orderBy: desc(userPrograms.createdAt),
    });
  }

  private async oneRepMaxMap(
    userId: string,
    exerciseIds: string[],
    db: DbOrTx,
  ): Promise<Map<string, number>> {
    if (exerciseIds.length === 0) return new Map();
    const rows = await db.query.oneRepMaxes.findMany({
      where: and(
        eq(oneRepMaxes.userId, userId),
        inArray(oneRepMaxes.exerciseId, [...new Set(exerciseIds)]),
      ),
    });
    return new Map(rows.map((r) => [r.exerciseId, r.value]));
  }

  private async upsertOneRepMax(
    db: DbOrTx,
    userId: string,
    exerciseId: string,
    value: number,
  ): Promise<void> {
    const rounded = round1(value);
    await db
      .insert(oneRepMaxes)
      .values({ userId, exerciseId, value: rounded })
      .onConflictDoUpdate({
        target: [oneRepMaxes.userId, oneRepMaxes.exerciseId],
        set: { value: rounded, updatedAt: new Date() },
      });
  }
}

/** Sets/reps of a rule without a 1RM (so the UI can still show "3 × 6–8"). */
function planShape(rule: ProgressionRule, position: { block: number; week: number }) {
  const dummy = planExercise(rule, position, {
    oneRepMax: 100,
    exercise: { bodyweightLoaded: false },
  });
  return { sets: dummy.sets, repsMin: dummy.repsMin, repsMax: dummy.repsMax, deload: dummy.deload };
}

function toUserProgramDto(
  row: UserProgramRow,
  program: ProgramRow,
  programName: string,
): UserProgramDto {
  return {
    id: row.id,
    programId: row.programId,
    programName,
    variant: row.variant,
    startedOn: row.startedOn,
    status: row.status,
    position: {
      block: row.currentBlock,
      week: row.currentWeek,
      weeksPerBlock: program.weeksPerBlock,
      blocks: program.blocks,
    },
  };
}
