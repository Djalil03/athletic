import { restToStore } from '@athletic/core';
import {
  closestCenter,
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { MoreHorizontal, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { phaseAt, type Phase } from '@/entities/cycle';
import {
  addExercise,
  addSet,
  isTouched,
  move,
  notebookOf,
  removeSet,
  reorder,
  replaceExercise,
  setRemoved,
  toggleSet,
  updateSet,
  type Notebook,
} from '@/entities/workout';
import { ExerciseCardSheet } from '@/entities/exercise';
import { ExercisePicker, OwnExerciseActions } from '@/features/pick-exercise';
import { LogWorkoutBar, type LoggedExercises } from '@/features/log-workout';
import { ReadinessLights } from '@/features/rate-readiness';
import { useRestTimerOn } from '@/features/rest-timer';
import {
  clearDraft,
  draftKey,
  loadDraft,
  ResumeDraftCard,
  saveDraft,
} from '@/features/workout-draft';
import { SaveMyWorkoutSheet } from '@/features/save-my-workout';
import {
  getLastTime,
  type ExerciseDto,
  type MyWorkoutPlanDto,
  type TodayDto,
  type WorkoutResultDto,
} from '@/shared/api';
import { Badge, Button, Card, IconButton, Menu, MenuItem, Sheet, TextArea } from '@/shared/ui';
import { NotebookExerciseCard } from './NotebookExerciseCard';

interface Props {
  /** The session's plan; null for a free workout. */
  plan: TodayDto | null;
  /** «Моя тренировка» run on its own (task 038): a free workout with this plan. */
  own?: MyWorkoutPlanDto | null;
  onLogged: (result: WorkoutResultDto, exercises: LoggedExercises) => void;
}

type Picker = { mode: 'add' } | { mode: 'replace'; key: string };

const NOTE_MAX = 1000;

/** The moment a set is ticked (read in event handlers only). */
const moment = () => Date.now();

/** "В прошлый раз" for an exercise picked during the workout; nothing if it cannot be had. */
const lastTimeOf = (exerciseId: string) => getLastTime(exerciseId).catch(() => null);

/**
 * The notebook (task 020, SPEC notebook T1–T6): the session as it is really done — replace,
 * leave out, add, reorder exercises, add or remove sets, rest between them, a note — then
 * "Записать тренировку". Kept on the device after every change. A free workout starts empty.
 */
export function WorkoutNotebook({ plan, own = null, onLogged }: Props) {
  const { t } = useTranslation();
  const key = draftKey(plan, own?.sessionId);
  // The plan the cards and sets go by: the programme's session, or «моя тренировка».
  const planned = plan ?? own;
  const [saving, setSaving] = useState(false);
  const [fresh] = useState(() => notebookOf(planned, crypto.randomUUID()));
  const [draft] = useState(() => loadDraft(key));
  const [asking, setAsking] = useState(draft !== null);
  const [nb, setNb] = useState<Notebook>(fresh);
  const [picker, setPicker] = useState<Picker | null>(null);
  const [info, setInfo] = useState<ExerciseDto | null>(null);
  const [noting, setNoting] = useState(false);
  const [warn, setWarn] = useState<string | null>(null);
  const restOn = useRestTimerOn();
  const [rest, setRest] = useState<{ key: string; index: number; since: number } | null>(null);
  const phase: Phase = plan ? phaseAt(plan.cycle, plan.userProgram.position) : 'accumulation';
  const plannedOf = (slotId: string | null) =>
    planned?.exercises.find((p) => p.sessionExerciseId === slotId) ?? null;

  // The draft after every change, once something happened (an untouched plan is no draft).
  useEffect(() => {
    if (!asking && isTouched(nb, fresh)) saveDraft(key, nb);
  }, [nb, asking, fresh, key]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
  );
  const nameOf = (id: string | number) =>
    nb.exercises.find((e) => e.key === id)?.exercise.name ?? '';
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('notebook.dndPicked', { name: nameOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over ? t('notebook.dndOver', { name: nameOf(active.id), over: nameOf(over.id) }) : undefined,
    onDragEnd: ({ active }) => t('notebook.dndDropped', { name: nameOf(active.id) }),
    onDragCancel: () => t('notebook.dndCancelled'),
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) setNb((n) => reorder(n, String(active.id), String(over.id)));
  };

  const tick = (exKey: string, index: number) => {
    const set = nb.exercises.find((e) => e.key === exKey)?.sets[index];
    if (!set) return;
    const now = moment();
    if (set.done) {
      setNb((n) => toggleSet(n, exKey, index, null));
      if (rest?.key === exKey && rest.index === index) setRest(null);
      return;
    }
    // The rest since the last ticked set goes with this one (T4); the clock starts again here.
    const seconds = restOn && rest ? restToStore((now - rest.since) / 1000) : null;
    setNb((n) => toggleSet(n, exKey, index, seconds));
    setRest(restOn ? { key: exKey, index, since: now } : null);
  };

  const pick = async (exercise: ExerciseDto) => {
    const target = picker;
    setPicker(null);
    const last = await lastTimeOf(exercise.id);
    if (target?.mode === 'replace') {
      const item = nb.exercises.find((e) => e.key === target.key);
      setNb((n) => replaceExercise(n, target.key, exercise, plannedOf(item?.slotId ?? null), last));
    } else {
      setNb((n) => addExercise(n, exercise, last));
    }
  };

  if (asking && draft) {
    return (
      <ResumeDraftCard
        onContinue={() => {
          setNb(draft);
          setAsking(false);
        }}
        onRestart={() => {
          clearDraft(key);
          setAsking(false);
        }}
      />
    );
  }

  const replacing =
    picker?.mode === 'replace' ? nb.exercises.find((e) => e.key === picker.key) : null;
  const replacingPlan = replacing ? plannedOf(replacing.slotId) : null;
  const position = plan?.userProgram.position;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-2">
          {plan && position && (
            <div className="flex flex-wrap items-center gap-2">
              {/* One's own programme is endless: no wave, no phase — just the week (task 038). */}
              {position.blocks === null || position.blocks === undefined ? (
                <span className="body-sm text-ink-muted">
                  {t('week.endless', { n: position.block + 1 })}
                </span>
              ) : (
                <>
                  <Badge tone={phase}>{t(`phase.${phase}`)}</Badge>
                  <span className="body-sm text-ink-muted">
                    {t('week.position', {
                      block: position.block + 1,
                      week: position.week + 1,
                      total: position.weeksPerBlock,
                    })}
                  </span>
                </>
              )}
            </div>
          )}
          <h1 className="display m-0">{plan?.sessionName ?? own?.name ?? t('notebook.free')}</h1>
        </div>
        <Menu
          trigger={
            <IconButton variant="secondary" aria-label={t('notebook.menu')}>
              <MoreHorizontal size={20} strokeWidth={2.2} aria-hidden />
            </IconButton>
          }
        >
          <MenuItem onSelect={() => setNoting(true)}>{t('notebook.note')}</MenuItem>
          {/* A free workout: keep what is in it as «моя тренировка» (task 038). */}
          {!plan && !own && nb.exercises.some((e) => !e.removed) && (
            <MenuItem onSelect={() => setSaving(true)}>{t('saveMine.title')}</MenuItem>
          )}
          <MenuItem
            onSelect={() => {
              clearDraft(key);
              setRest(null);
              setNb(notebookOf(planned, crypto.randomUUID()));
            }}
          >
            {t('notebook.reset')}
          </MenuItem>
        </Menu>
      </header>

      <Card tone="flat" id="readiness">
        <ReadinessLights
          value={nb.readiness}
          onChange={(readiness) => {
            setNb((n) => ({ ...n, readiness }));
            setWarn(null);
          }}
        />
      </Card>

      {!plan && nb.exercises.length === 0 && (
        <p className="body m-0 text-ink-muted">{t('notebook.freeHint')}</p>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{ announcements }}
      >
        <SortableContext
          items={nb.exercises.map((e) => e.key)}
          strategy={verticalListSortingStrategy}
        >
          <ol className="m-0 flex list-none flex-col gap-4 p-0">
            {nb.exercises.map((item, i) => (
              <NotebookExerciseCard
                key={item.key}
                item={item}
                planned={plannedOf(item.slotId)}
                phase={phase}
                isFirst={i === 0}
                isLast={i === nb.exercises.length - 1}
                restSince={rest?.key === item.key ? { index: rest.index, since: rest.since } : null}
                onTick={(index) => tick(item.key, index)}
                onSetChange={(index, update) => setNb((n) => updateSet(n, item.key, index, update))}
                onLower={(load) =>
                  setNb((n) => ({
                    ...n,
                    exercises: n.exercises.map((e) =>
                      e.key === item.key
                        ? { ...e, sets: e.sets.map((s) => (s.done ? s : { ...s, load })) }
                        : e,
                    ),
                  }))
                }
                onAddSet={() => setNb((n) => addSet(n, item.key))}
                onRemoveLastSet={() => setNb((n) => removeSet(n, item.key, item.sets.length - 1))}
                onReplace={() => setPicker({ mode: 'replace', key: item.key })}
                onRemove={() => setNb((n) => setRemoved(n, item.key, true))}
                onRestore={() => setNb((n) => setRemoved(n, item.key, false))}
                onMove={(delta) => setNb((n) => move(n, item.key, delta))}
                onInfo={() => setInfo(item.exercise)}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>

      <Button
        variant="ghost"
        size={plan ? 'md' : 'lg'}
        className="self-start"
        onClick={() => setPicker({ mode: 'add' })}
      >
        <Plus size={20} strokeWidth={2.4} aria-hidden />
        {t('notebook.addExercise')}
      </Button>

      {saving && (
        <SaveMyWorkoutSheet
          open
          onOpenChange={setSaving}
          exercises={nb.exercises
            .filter((e) => !e.removed)
            .map((e) => ({ exercise: e.exercise, sets: Math.max(1, e.sets.length) }))}
        />
      )}

      <LogWorkoutBar
        plan={plan}
        sourceSessionId={own?.sessionId}
        notebook={nb}
        warn={warn}
        onNeedReadiness={() => {
          setWarn(t('today.needReadiness'));
          document
            .getElementById('readiness')
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }}
        onLogged={(result, exercises) => {
          clearDraft(key);
          onLogged(result, exercises);
        }}
      />

      <ExercisePicker
        open={picker !== null}
        onOpenChange={(open) => {
          if (!open) setPicker(null);
        }}
        title={
          replacing
            ? `${t('notebook.replace')}: ${replacing.exercise.name}`
            : t('notebook.addExercise')
        }
        alternatives={replacingPlan ? [replacingPlan.exercise, ...replacingPlan.alternatives] : []}
        exclude={replacing ? [replacing.exercise.id] : []}
        pickLabel={replacing ? t('card.replaceWith') : t('card.add')}
        onPick={(e) => void pick(e)}
      />

      {/* Opened by the name: closing it returns to the notebook as it was. */}
      <ExerciseCardSheet
        exercise={info}
        onClose={() => setInfo(null)}
        extra={(card, close) => <OwnExerciseActions card={card} onGone={close} />}
      />

      <Sheet
        open={noting}
        onOpenChange={setNoting}
        title={t('notebook.note')}
        closeLabel={t('week.close')}
        footer={
          <Button variant="primary" size="lg" block onClick={() => setNoting(false)}>
            {t('notebook.noteDone')}
          </Button>
        }
      >
        <TextArea
          label={t('notebook.noteLabel')}
          value={nb.notes}
          maxLength={NOTE_MAX}
          rows={5}
          onChange={(e) => {
            const notes = e.target.value;
            setNb((n) => ({ ...n, notes }));
          }}
        />
      </Sheet>
    </div>
  );
}
