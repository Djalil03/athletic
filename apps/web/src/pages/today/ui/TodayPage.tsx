import { Link, useNavigate } from '@tanstack/react-router';
import { Check, MoreHorizontal } from 'lucide-react';
import { lazy, Suspense, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { phaseAt, weekIndex } from '@/entities/cycle';
import {
  AdvanceWeekSheet,
  hideStalledWeek,
  isStalledWeekHidden,
  StalledWeekCard,
} from '@/features/advance-week';
import { isReviewPostponed, postponeReview, ReviewInvite } from '@/features/decide-review';
import { RememberChangesSheet } from '@/features/remember-changes';
import { draftKey, loadDraft } from '@/features/workout-draft';
import {
  useGetCalendar,
  useGetToday,
  useGetTodaySession,
  useListPrograms,
  type TodayDto,
} from '@/shared/api';
import { errorText, localIsoDate } from '@/shared/lib';
import { Badge, Button, Card, ErrorNote, IconButton, Menu, MenuItem, Skeleton } from '@/shared/ui';
import { CycleWave } from '@/widgets/cycle-wave';
import { WaterCard } from '@/widgets/water-card';
import { WeekStrip } from '@/widgets/week-strip';
import { MonthSummary } from './MonthSummary';
import { NutritionToday } from './NutritionToday';
import { WeekDays } from './WeekDays';

// The sheet opens on a tap: its file is loaded then (task 066).
const RecommendSheet = lazy(() =>
  import('@/features/recommend-program').then((m) => ({ default: m.RecommendSheet })),
);

/** «Присед, жим, тяга»: the first three exercises of a session. */
const MAIN_SHOWN = 3;

/**
 * The main screen (task 053, SPEC app-v2 H1–H5): what there is today — the week with its days,
 * the day's workout, food, water and a few numbers of progress. Each block loads on its own; on a
 * wide screen the workout is on the left and the rest on the right.
 */
export function TodayPage({ remember }: { remember?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // «Запомнить в программе?» once, after the result's «Готово» (021, 051); then off the address.
  const asked = useCallback(
    () => void navigate({ to: '/', search: {}, replace: true }),
    [navigate],
  );

  return (
    <div className="flex flex-col gap-5">
      {remember && <RememberChangesSheet workoutId={remember} onClose={asked} />}
      <h1 className="display m-0">{t('today.title')}</h1>
      <WeekDays />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
        <section aria-label={t('today.workoutBlock')} className="flex min-w-0 flex-col gap-5">
          <Training />
        </section>
        <section aria-label={t('today.dayBlock')} className="flex min-w-0 flex-col gap-5">
          <NutritionToday />
          <WaterCard date={localIsoDate()} />
          <MonthSummary />
        </section>
      </div>
    </div>
  );
}

/** The workout block: the week of the programme, a wave review over it, or no programme yet. */
function Training() {
  const { t } = useTranslation();
  const today = useGetToday();
  // Re-renders after "later" (the choice itself lives in localStorage until the end of the day).
  const [, setLater] = useState(0);

  if (today.error) return <ErrorNote>{errorText(t, today.error)}</ErrorNote>;
  if (today.isPending) return <Skeleton className="h-80" label={t('today.loadingWorkout')} />;
  if (!today.data) return <NoProgram />;
  const plan = today.data;
  const { id: userProgramId, position } = plan.userProgram;
  // A block ended and its review waits: it stands in for the card, unless put off today.
  if (plan.hasPendingReview && !isReviewPostponed(userProgramId, position.block)) {
    return (
      <ReviewInvite
        block={position.block}
        onLater={() => {
          postponeReview(userProgramId, position.block);
          setLater((n) => n + 1);
        }}
      />
    );
  }
  return <WorkoutCard key={`${String(plan.week.block)}-${String(plan.week.week)}`} today={plan} />;
}

/**
 * No programme yet: a free workout now, or «Подобрать программу» in three questions (035) and
 * the whole catalogue.
 */
function NoProgram() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [picking, setPicking] = useState(false);
  const programs = useListPrograms();
  const sports = [
    ...new Set((programs.data ?? []).filter((p) => p.goal === 'sport').map((p) => p.sport)),
  ];
  return (
    <Card tone="raised" className="flex flex-col items-start gap-4">
      <h2 className="title m-0">{t('today.noProgram')}</h2>
      <p className="body m-0 text-ink-muted">{t('today.noProgramHint')}</p>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="primary" size="lg">
          <Link to="/workout/free">{t('today.freeWorkout')}</Link>
        </Button>
        <Button variant="secondary" size="lg" onClick={() => setPicking(true)}>
          {t('programs.pickCta')}
        </Button>
      </div>
      <Link to="/programs" className="label text-ink underline underline-offset-4">
        {t('today.pickProgram')}
      </Link>
      {picking && (
        <Suspense fallback={null}>
          <RecommendSheet
            open
            onOpenChange={setPicking}
            sports={sports}
            onSeeAll={() => void navigate({ to: '/programs' })}
          />
        </Suspense>
      )}
    </Card>
  );
}

/**
 * The day's workout (H2): «Неделя W из N» and the programme, the wave of the block, the session
 * picked — «5 упражнений · ~55 мин · …» — the sessions of the week (019), and «Начать» /
 * «Продолжить тренировку». After a workout today: «Тренировка записана ✓» and the next one.
 */
function WorkoutCard({ today }: { today: TodayDto }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { week, userProgram } = today;
  const { position } = userProgram;
  const phase = phaseAt(today.cycle, position);
  const [selected, setSelected] = useState<string>(week.next ?? today.sessionId);
  const [advancing, setAdvancing] = useState(false);
  const [, setHidden] = useState(0);
  const other = useGetTodaySession(selected, { query: { enabled: selected !== today.sessionId } });
  const shown = selected === today.sessionId ? today : other.data;
  const date = localIsoDate();
  const loggedToday = (useGetCalendar({ from: date, to: date }).data?.dates ?? []).includes(date);
  const stalled =
    week.stalled &&
    week.days !== null &&
    week.days !== undefined &&
    !isStalledWeekHidden(userProgram.id, week.block, week.week);
  const endless = position.blocks === null || position.blocks === undefined;
  // A workout folded with «Свернуть» (or left in a closed tab): its ticks wait on the device.
  const resumable = shown ? loadDraft(draftKey(shown)) !== null : false;

  return (
    <Card tone="raised" className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        {/* One's own programme is endless: no phase, no wave — «Неделя n» (task 038). */}
        <Badge tone={endless ? 'neutral' : phase}>
          {endless
            ? t('week.endless', { n: position.block + 1 })
            : t('today.weekOf', { w: position.week + 1, n: position.weeksPerBlock })}
        </Badge>
        <span className="flex min-w-0 items-center gap-1">
          <span className="body-sm truncate text-ink-muted">{userProgram.programName}</span>
          <Menu
            trigger={
              <IconButton variant="ghost" aria-label={t('week.menu')}>
                <MoreHorizontal size={20} strokeWidth={2.2} aria-hidden />
              </IconButton>
            }
          >
            <MenuItem onSelect={() => setAdvancing(true)}>{t('week.advance')}</MenuItem>
          </Menu>
        </span>
      </div>

      {!endless && (
        <CycleWave
          compact
          weeks={today.cycle}
          weeksPerBlock={position.weeksPerBlock}
          current={weekIndex(position)}
          label={t('cycle.label', { weeks: today.cycle.length })}
        />
      )}

      {stalled && (
        <StalledWeekCard
          days={week.days!}
          onAdvance={() => setAdvancing(true)}
          onLater={() => {
            hideStalledWeek(userProgram.id, week.block, week.week);
            setHidden((n) => n + 1);
          }}
        />
      )}

      {loggedToday && (
        <p className="label m-0 inline-flex items-center gap-1.5">
          <Check size={18} strokeWidth={2.6} aria-hidden className="text-success" />
          {t('today.logged')}
        </p>
      )}

      {shown ? (
        <div className="flex flex-col gap-1">
          <h2 className="title m-0">
            {loggedToday ? t('today.nextSession', { name: shown.sessionName }) : shown.sessionName}
          </h2>
          <p className="body-sm m-0 text-ink-muted">
            {[
              t('today.exercisesCount', { count: shown.exercises.length }),
              t('today.aboutMinutes', { m: shown.durationMinutes }),
              shown.exercises
                .slice(0, MAIN_SHOWN)
                .map((e) => e.exercise.name)
                .join(', '),
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      ) : other.error ? (
        <ErrorNote>{errorText(t, other.error)}</ErrorNote>
      ) : (
        <Skeleton className="h-12" label={t('today.loadingWorkout')} />
      )}

      <WeekStrip
        items={week.items}
        selected={selected}
        onSelect={setSelected}
        onOpenDone={() => void navigate({ to: '/progress' })}
      />

      <div className="flex flex-col gap-2">
        <Button
          variant="primary"
          size="lg"
          block
          disabled={!shown}
          onClick={() =>
            void navigate({
              to: '/workout/$sessionId',
              params: { sessionId: selected },
              search: resumable ? { resume: true } : {},
            })
          }
        >
          {resumable ? t('week.continue') : t('today.startWorkout')}
        </Button>
        <Button asChild variant="ghost" block>
          <Link to="/workout/free">{t('today.freeWorkout')}</Link>
        </Button>
      </div>

      <AdvanceWeekSheet
        open={advancing}
        onOpenChange={setAdvancing}
        week={week}
        weeksPerBlock={position.weeksPerBlock}
      />
    </Card>
  );
}
