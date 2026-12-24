import { Inject, Injectable } from '@nestjs/common';
import { ALWAYS_AVAILABLE, LOCALES, type Locale } from '@athletic/core';
import {
  and,
  arrayContains,
  asc,
  count,
  eq,
  inArray,
  countDistinct,
  desc,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from 'drizzle-orm';
import type { Db } from '../../../shared/db/client.js';
import { DB } from '../../../shared/db/db.module.js';
import { assertUnchanged } from '../../../shared/db/optimistic-lock.js';
import {
  exercises,
  exerciseTranslations,
  programSessions,
  programs,
  sessionExercises,
  setLogs,
  users,
  workouts,
} from '../../../shared/db/schema.js';
import { pickTranslation, type Id } from '../../../shared/kernel/index.js';
import type {
  Exercise,
  ExerciseDraft,
  ExerciseUsage,
  TranslationPatch,
} from '../domain/exercise.js';
import {
  groupMuscles,
  SEARCH_SETTINGS,
  type ExerciseHit,
  type ExerciseSearch,
} from '../domain/exercise-search.js';
import type { UserExercise } from '../domain/own-exercise.js';
import { cleanTranslations } from '../domain/translations.js';
import type { ExerciseRepository } from '../domain/ports.js';

type Row = typeof exercises.$inferSelect & { translations: Exercise['translations'] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const toExercise = (r: Row): Exercise => ({
  id: r.id,
  slug: r.slug,
  equipment: r.equipment,
  primaryMuscles: r.primaryMuscles,
  secondaryMuscles: r.secondaryMuscles,
  movements: r.movements,
  bodyweightLoaded: r.bodyweightLoaded,
  repTolerance: r.repTolerance,
  category: r.category,
  level: r.level,
  mechanic: r.mechanic,
  force: r.force,
  images: r.images,
  source: r.source,
  sourceRef: r.sourceRef,
  hidden: r.hidden,
  ownerId: r.ownerId,
  reviewPriority: r.reviewPriority,
  translations: r.translations,
  updatedAt: r.updatedAt,
});

@Injectable()
export class DrizzleExerciseRepository implements ExerciseRepository {
  constructor(@Inject(DB) private readonly db: Db) {}

  /**
   * One query ranks the page (S1–S3); the exercises themselves are loaded after it. Recent
   * exercises come from the user's workouts and the gym from the profile: read here like `usage`
   * reads the logged sets, so the search stays one round trip.
   */
  async search(
    userId: Id,
    locale: Locale,
    q: ExerciseSearch,
  ): Promise<{ hits: ExerciseHit[]; more: boolean }> {
    const list = (values: readonly string[]) =>
      sql`array[${sql.join(
        values.map((v) => sql`${v}`),
        sql`, `,
      )}]::text[]`;
    const text = q.query?.trim() ? q.query.trim() : null;
    const filters: SQL[] = [
      sql`(e.owner_id is null or e.owner_id = ${userId})`,
      sql`not e.hidden`,
      sql`e.category::text = any(${list(q.categories)})`,
    ];
    if (q.level) filters.push(sql`e.level = ${q.level}`);
    if (q.muscle)
      filters.push(
        sql`(${q.muscle} = any(e.primary_muscles) or ${q.muscle} = any(e.secondary_muscles))`,
      );
    if (q.muscleGroup) filters.push(sql`e.primary_muscles && ${list(groupMuscles(q.muscleGroup))}`);
    if (q.equipment.length) filters.push(sql`e.equipment && ${list(q.equipment)}`);
    if (q.myGym)
      filters.push(
        sql`(g.gym_equipment is null or e.equipment <@ (g.gym_equipment || ${list(ALWAYS_AVAILABLE)}))`,
      );
    if (text) filters.push(sql`(s.exact or s.sim >= ${SEARCH_SETTINGS.similarity})`);

    // Names and aliases in the user's language, Russian and English; ё = е, case ignored.
    const scored = text
      ? sql`
        select t.exercise_id,
          max(greatest(
            similarity(exercise_search_text(t.name), p.q),
            word_similarity(p.q, exercise_search_text(t.name)),
            similarity(exercise_search_text(t.aliases), p.q),
            word_similarity(p.q, exercise_search_text(t.aliases))
          )) as sim,
          bool_or(
            exercise_search_text(t.name) = p.q
            or exists (select 1 from unnest(t.aliases) a where exercise_search_text(a) = p.q)
          ) as exact
        from exercise_translations t, (select exercise_search_text(${text}::text) as q) p
        where t.locale in (${locale}, 'ru', 'en')
        group by t.exercise_id`
      : sql`select null::uuid as exercise_id, 0::real as sim, false as exact where false`;

    // A replacement without a text (task 066): 0 same muscles and same force, 1 same muscles,
    // 2 the rest; inside a group the gym first, then what was done lately, then by name.
    const base = !text && q.similarTo?.primaryMuscles.length ? q.similarTo : null;
    const likeness = base
      ? sql`(case
          when e.primary_muscles && ${list(base.primaryMuscles)}
            then (case when ${base.force}::text is not null and e.force::text = ${base.force}::text then 0 else 1 end)
          else 2 end)`
      : sql`0::int`;
    const sameSet = base
      ? sql`(e.primary_muscles <@ ${list(base.primaryMuscles)} and e.primary_muscles @> ${list(base.primaryMuscles)}) desc,`
      : sql``;
    const inGym = base
      ? sql`(g.gym_equipment is null or e.equipment <@ (g.gym_equipment || ${list(ALWAYS_AVAILABLE)})) desc,`
      : sql``;

    const rows = await this.db.execute<{ id: Id; recent: boolean }>(sql`
      with scored as (${scored}),
      recent as (
        select distinct l.exercise_id
        from set_logs l join workouts w on w.id = l.workout_id
        where w.user_id = ${userId}
          and w.performed_on >= current_date - ${SEARCH_SETTINGS.recentDays}::int
      )
      select e.id, (r.exercise_id is not null) as recent
      from exercises e
      cross join (select gym_equipment from users where id = ${userId}) g
      left join scored s on s.exercise_id = e.id
      left join recent r on r.exercise_id = e.id
      left join exercise_translations tl on tl.exercise_id = e.id and tl.locale = ${locale}
      left join exercise_translations tr on tr.exercise_id = e.id and tr.locale = 'ru'
      where ${sql.join(filters, sql` and `)}
      order by
        ${likeness},
        ${sameSet}
        ${inGym}
        (r.exercise_id is not null) desc,
        coalesce(s.exact, false) desc,
        coalesce(s.sim, 0) desc,
        (coalesce(tl.status, tr.status) = 'reviewed') desc,
        coalesce(tl.name, tr.name, e.slug) asc,
        e.id
      offset ${q.offset} limit ${q.limit + 1}`);

    const page = rows.rows.slice(0, q.limit);
    const byId = new Map((await this.byIds(page.map((r) => r.id))).map((e) => [e.id, e]));
    return {
      // Deleted between the two reads (another request): not on the page, no crash (task 058).
      hits: page.flatMap((r) => {
        const exercise = byId.get(r.id);
        return exercise ? [{ exercise, recent: r.recent }] : [];
      }),
      more: rows.rows.length > q.limit,
    };
  }

  async findVisible(userId: Id, idOrSlug: string): Promise<Exercise | null> {
    const row = await this.db.query.exercises.findFirst({
      where: and(
        UUID.test(idOrSlug) ? eq(exercises.id, idOrSlug) : eq(exercises.slug, idOrSlug),
        or(isNull(exercises.ownerId), eq(exercises.ownerId, userId)),
      ),
      with: { translations: true },
    });
    return row ? toExercise(row) : null;
  }

  async byIds(ids: readonly Id[]): Promise<Exercise[]> {
    const rows = await this.db.query.exercises.findMany({
      where: inArray(exercises.id, [...ids]),
      with: { translations: true },
    });
    return rows.map(toExercise);
  }

  async listShared(): Promise<Exercise[]> {
    const rows = await this.db.query.exercises.findMany({
      where: isNull(exercises.ownerId),
      with: { translations: true },
      orderBy: asc(exercises.slug),
    });
    return rows.map(toExercise);
  }

  async findShared(id: Id): Promise<Exercise | null> {
    const row = await this.db.query.exercises.findFirst({
      where: and(eq(exercises.id, id), isNull(exercises.ownerId)),
      with: { translations: true },
    });
    return row ? toExercise(row) : null;
  }

  async slugTaken(slug: string): Promise<boolean> {
    const row = await this.db.query.exercises.findFirst({
      where: eq(exercises.slug, slug),
      columns: { id: true },
    });
    return row !== undefined;
  }

  async existing(ids: readonly Id[]): Promise<Set<Id>> {
    if (ids.length === 0) return new Set();
    const rows = await this.db
      .select({ id: exercises.id })
      .from(exercises)
      .where(inArray(exercises.id, [...new Set(ids)]));
    return new Set(rows.map((r) => r.id));
  }

  create(draft: ExerciseDraft): Promise<Id> {
    return this.db.transaction(async (tx) => {
      const { translations, ...fields } = draft;
      const [row] = await tx.insert(exercises).values(fields).returning({ id: exercises.id });
      const rows = cleanTranslations(translations);
      if (rows.length)
        await tx
          .insert(exerciseTranslations)
          .values(rows.map((t) => ({ ...t, exerciseId: row.id })));
      return row.id;
    });
  }

  async replace(id: Id, draft: Omit<ExerciseDraft, 'slug'>, expected?: Date): Promise<void> {
    await this.db.transaction(async (tx) => {
      await assertUnchanged(tx, exercises, exercises, id, expected);
      const { translations, ...fields } = draft;
      // updatedAt past importedAt: the import leaves this exercise as the admin made it (024).
      await tx
        .update(exercises)
        .set({ ...fields, updatedAt: new Date() })
        .where(eq(exercises.id, id));
      await tx.delete(exerciseTranslations).where(eq(exerciseTranslations.exerciseId, id));
      const rows = cleanTranslations(translations);
      if (rows.length)
        await tx.insert(exerciseTranslations).values(rows.map((t) => ({ ...t, exerciseId: id })));
    });
  }

  async usage(id: Id, locale: Locale): Promise<ExerciseUsage> {
    const slots = await this.db
      .selectDistinct({ programId: programSessions.programId })
      .from(sessionExercises)
      .innerJoin(programSessions, eq(programSessions.id, sessionExercises.sessionId))
      .where(
        or(
          eq(sessionExercises.exerciseId, id),
          arrayContains(sessionExercises.alternativeIds, [id]),
        ),
      );
    const used = slots.length
      ? await this.db.query.programs.findMany({
          where: inArray(
            programs.id,
            slots.map((s) => s.programId),
          ),
          with: { translations: true },
          orderBy: asc(programs.slug),
        })
      : [];
    const [logged] = await this.db
      .select({ n: count() })
      .from(setLogs)
      .where(eq(setLogs.exerciseId, id));
    return {
      programs: used.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: pickTranslation(p.translations, locale)?.name ?? p.slug,
      })),
      loggedSets: logged.n,
    };
  }

  async delete(id: Id): Promise<void> {
    await this.db.delete(exercises).where(eq(exercises.id, id));
  }

  async updateTranslation(id: Id, locale: Locale, patch: TranslationPatch): Promise<boolean> {
    return this.db.transaction(async (tx) => {
      const set = {
        ...(patch.name !== undefined && { name: patch.name.trim() }),
        ...(patch.aliases !== undefined && {
          aliases: [...new Set(patch.aliases.map((a) => a.trim()))].filter(Boolean),
        }),
        ...(patch.technique !== undefined && { technique: patch.technique?.trim() || null }),
        ...(patch.status !== undefined && { status: patch.status }),
      };
      const rows = Object.keys(set).length
        ? await tx
            .update(exerciseTranslations)
            .set(set)
            .where(
              and(eq(exerciseTranslations.exerciseId, id), eq(exerciseTranslations.locale, locale)),
            )
            .returning({ id: exerciseTranslations.exerciseId })
        : [{ id }];
      // A read-through text is the admin's: the import leaves this exercise alone from now on.
      if (rows.length)
        await tx.update(exercises).set({ updatedAt: new Date() }).where(eq(exercises.id, id));
      return rows.length > 0;
    });
  }

  createOwn(ownerId: Id, draft: ExerciseDraft): Promise<Id> {
    return this.db.transaction(async (tx) => {
      const { translations, ...fields } = draft;
      const [row] = await tx
        .insert(exercises)
        .values({ ...fields, ownerId, source: 'user' })
        .returning({ id: exercises.id });
      await tx
        .insert(exerciseTranslations)
        .values(cleanTranslations(translations).map((t) => ({ ...t, exerciseId: row.id })));
      return row.id;
    });
  }

  async findOwn(ownerId: Id, id: Id): Promise<Exercise | null> {
    const row = await this.db.query.exercises.findFirst({
      where: and(eq(exercises.id, id), eq(exercises.ownerId, ownerId)),
      with: { translations: true },
    });
    return row ? toExercise(row) : null;
  }

  async setHidden(id: Id, hidden: boolean): Promise<void> {
    await this.db
      .update(exercises)
      .set({ hidden, updatedAt: new Date() })
      .where(eq(exercises.id, id));
  }

  async similarShared(
    name: string,
    min: number,
  ): Promise<{ id: Id; slug: string; name: string } | null> {
    const rows = await this.db.execute<{ id: Id; slug: string; name: string }>(sql`
      select e.id, e.slug, t.name
      from exercise_translations t join exercises e on e.id = t.exercise_id
      where e.owner_id is null and not e.hidden
        and similarity(exercise_search_text(t.name), exercise_search_text(${name}::text)) >= ${min}
      order by similarity(exercise_search_text(t.name), exercise_search_text(${name}::text)) desc
      limit 1`);
    return rows.rows[0] ?? null;
  }

  async listUserMade(): Promise<UserExercise[]> {
    const rows = await this.db.query.exercises.findMany({
      where: isNotNull(exercises.ownerId),
      with: { translations: true },
      orderBy: desc(exercises.createdAt),
    });
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const owners = await this.db
      .select({ id: users.id, email: users.email, displayName: users.displayName })
      .from(users)
      .where(inArray(users.id, [...new Set(rows.map((r) => r.ownerId!))]));
    const used = await this.db
      .select({ exerciseId: setLogs.exerciseId, n: countDistinct(setLogs.workoutId) })
      .from(setLogs)
      .innerJoin(workouts, eq(workouts.id, setLogs.workoutId))
      .where(inArray(setLogs.exerciseId, ids))
      .groupBy(setLogs.exerciseId);
    const ownerOf = new Map(owners.map((o) => [o.id, o]));
    const usedBy = new Map(used.map((u) => [u.exerciseId, u.n]));
    return rows.map((r) => ({
      exercise: toExercise(r),
      owner: ownerOf.get(r.ownerId!)!,
      workouts: usedBy.get(r.id) ?? 0,
    }));
  }

  async publish(id: Id): Promise<void> {
    await this.db.transaction(async (tx) => {
      await tx
        .update(exercises)
        .set({ ownerId: null, source: 'athletic', updatedAt: new Date() })
        .where(eq(exercises.id, id));
      const rows = await tx
        .select()
        .from(exerciseTranslations)
        .where(eq(exerciseTranslations.exerciseId, id));
      const authored = rows[0];
      const missing = LOCALES.filter((l) => !rows.some((r) => r.locale === l));
      if (authored && missing.length)
        await tx.insert(exerciseTranslations).values(
          missing.map((locale) => ({
            exerciseId: id,
            locale,
            name: authored.name,
            technique: authored.technique,
            aliases: [],
            status: 'machine' as const,
          })),
        );
    });
  }
}
