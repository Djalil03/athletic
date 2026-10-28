import { Link, useNavigate } from '@tanstack/react-router';
import { MoreHorizontal } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { phaseAt, weekIndex } from '@/entities/cycle';
import {
  AdvanceWeekSheet,
  hideStalledWeek,
  isStalledWeekHidden,
  StalledWeekCard,
} from '@/features/advance-week';
import { isReviewPostponed, postponeReview, ReviewInvite } from '@/features/decide-review';
import { RecommendSheet } from '@/features/recommend-program';
import { RememberChangesSheet } from '@/features/remember-changes';
import { draftKey, loadDraft } from '@/features/workout-draft';
import { useGetToday, useGetTodaySession, useListPrograms, type TodayDto } from '@/shared/api';
import { errorText, localIsoDate } from '@/shared/lib';
import { Badge, Button, Card, ErrorNote, IconButton, Menu, MenuItem, Spinner } from '@/shared/ui';
import { CycleWave } from '@/widgets/cycle-wave';
import { WaterCard } from '@/widgets/water-card';
import { WeekStrip } from '@/widgets/week-strip';
import { SessionPreview } from './SessionPreview';

/**
 * No programme yet — the first visit: «Подобрать программу» in three questions (035), or the
 * whole catalogue.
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
    <section className="flex flex-col items-start gap-4 py-10">
      <h1 className="display m-0">{t('today.noProgram')}</h1>
      <p className="body m-0 max-w-md text-ink-muted">{t('today.noProgramHint')}</p>
      <div className="flex flex-wrap gap-3">
        <Button variant="primary" size="lg" onClick={() => setPicking(true)}>
          {t('programs.pickCta')}
        </Button>
        <Button asChild variant="secondary" size="lg">
          <Link to="/programs">{t('today.pickProgram')}</Link>
        </Button>
      </div>
      <RecommendSheet
        open={picking}
        onOpenChange={setPicking}
        sports={sports}
        onSeeAll={() => void navigate({ to: '/programs' })}
      />
    </section>
  );
}

export function TodayPage({ remember }: { remember?: string }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const today = useGetToday();
  // Re-renders after "later" (the choice itself lives in localStorage until the end of the day).
  const [, setLater] = useState(0);
  // «Запомнить в программе?» once, after the result's «Готово» (021, 051); then off the address.
  const asked = useCallback(
    () => void navigate({ to: '/', search: {}, replace: true }),
    [navigate],
  );
  const sheet = remember ? <RememberChangesSheet workoutId={remember} onClose={asked} /> : null;

  if (today.error) return <ErrorNote>{errorText(t, today.error)}</ErrorNote>;
  if (today.isPending) return <Spinner />;
  if (!today.data) return <NoProgram />;
  const plan = today.data;
  const { id: userProgramId, position } = plan.userProgram;
  // A block ended and its review waits: show it instead of the week, unless put off today.
  if (plan.hasPendingReview && !isReviewPostponed(userProgramId, position.block)) {
    return (
      <>
        {sheet}
        <ReviewInvite
          block={position.block}
          onLater={() => {
            postponeReview(userProgramId, position.block);
            setLater((n) => n + 1);
          }}
        />
      </>
    );
  }
  return (
    <>
      {sheet}
      <WeekOverview key={`${String(plan.week.block)}-${String(plan.week.week)}`} today={plan} />
    </>
  );
}

/**
 * The current week (task 019): where the block is, the sessions of the week in any order, the
 * plan of the one picked (the first to do by default) and "Начать" for it.
 */
function WeekOverview({ today }: { today: TodayDto }) {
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
  const stalled =
    week.stalled &&
    week.days !== null &&
    week.days !== undefined &&
    !isStalledWeekHidden(userProgram.id, week.block, week.week);

  const endless = position.blocks === null || position.blocks === undefined;
  // A workout folded with «Свернуть» (or left in a closed tab): its ticks wait on the device.
  const resumable = shown ? loadDraft(draftKey(shown)) !== null : false;

  return (
    <div className="flex flex-col gap-6">
      <Card tone="flat" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {/* One's own programme is endless: no phase, no wave — «Неделя n» (task 038). */}
            {endless ? (
              <h1 className="body-sm m-0 font-normal text-ink-muted">
                {t('week.endless', { n: position.block + 1 })}
              </h1>
            ) : (
              <>
                <Badge tone={phase}>{t(`phase.${phase}`)}</Badge>
                <h1 className="body-sm m-0 font-normal text-ink-muted">
                  {t('week.position', {
                    block: position.block + 1,
                    week: position.week + 1,
                    total: position.weeksPerBlock,
                  })}
                </h1>
              </>
            )}
          </div>
          <Menu
            trigger={
              <IconButton variant="secondary" aria-label={t('week.menu')}>
                <MoreHorizontal size={20} strokeWidth={2.2} aria-hidden />
              </IconButton>
            }
          >
            <MenuItem onSelect={() => setAdvancing(true)}>{t('week.advance')}</MenuItem>
          </Menu>
        </div>
        <CycleWave
          weeks={today.cycle}
          weeksPerBlock={position.weeksPerBlock}
          current={weekIndex(position)}
          label={t('cycle.label', { weeks: today.cycle.length })}
        />
      </Card>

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

      <WeekStrip
        items={week.items}
        selected={selected}
        onSelect={setSelected}
        onOpenDone={() => void navigate({ to: '/progress' })}
      />

      {shown ? (
        <SessionPreview plan={shown} />
      ) : other.error ? (
        <ErrorNote>{errorText(t, other.error)}</ErrorNote>
      ) : (
        <Spinner />
      )}

      {/* The day's water (task 052); «Сегодня» as a hub of the day comes with 053. */}
      <WaterCard date={localIsoDate()} />

      <div className="sticky bottom-[calc(var(--nav-h)+var(--space-3))] z-20 -mx-2 flex flex-col gap-2 rounded-xl bg-glass p-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:bottom-4">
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
          {resumable
            ? t('week.continue', { name: shown?.sessionName ?? '' })
            : t('week.start', { name: shown?.sessionName ?? '' })}
        </Button>
        <Button asChild variant="secondary" block>
          <Link to="/workout/free">{t('week.free')}</Link>
        </Button>
      </div>

      <AdvanceWeekSheet
        open={advancing}
        onOpenChange={setAdvancing}
        week={week}
        weeksPerBlock={position.weeksPerBlock}
      />
    </div>
  );
}
