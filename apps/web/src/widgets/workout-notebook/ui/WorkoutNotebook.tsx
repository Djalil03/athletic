import { lastTime as lastOf, restToStore } from '@athletic/core';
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
import { Check, ChevronDown, MoreHorizontal, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { phaseAt, type Phase } from '@/entities/cycle';
import {
  addExercise,
  addSet,
  carryLoad,
  carryTargets,
  currentOf,
  isComplete,
  isTouched,
  move,
  notebookOf,
  progressOf,
  removeSet,
  reorder,
  replaceExercise,
  setRemoved,
  tickAll,
  toggleSet,
  updateSet,
  type Notebook,
  type NotebookExercise,
} from '@/entities/workout';
import { ExerciseCardSheet } from '@/entities/exercise';
import { EditSetSheet, type SetValues } from '@/features/edit-set';
import { ExercisePicker, OwnExerciseActions } from '@/features/pick-exercise';
import { LogWorkoutBar, type LoggedExercises } from '@/features/log-workout';
import { ReadinessButton, ReadinessLights } from '@/features/rate-readiness';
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
import { currentLocale } from '@/shared/i18n';
import { cn, formatKg } from '@/shared/lib';
import {
  Badge,
  Button,
  IconButton,
  Menu,
  MenuItem,
  SegmentedControl,
  Sheet,
  TextArea,
  toast,
} from '@/shared/ui';
import { loadMode, saveMode, type NotebookMode } from '../model/mode';
import { NotebookExerciseCard } from './NotebookExerciseCard';

interface Props {
  /** The session's plan; null for a free workout. */
  plan: TodayDto | null;
  /** «Моя тренировка» run on its own (task 038): a free workout with this plan. */
  own?: MyWorkoutPlanDto | null;
  /** «Продолжить тренировку» chosen already (Today, after «Свернуть»): the draft, no question. */
  resume?: boolean;
  /** «Свернуть»: away from the notebook; the draft stays on the device. */
  onCollapse: () => void;
  onLogged: (result: WorkoutResultDto, exercises: LoggedExercises) => void;
}

type Picker = { mode: 'add' } | { mode: 'replace'; key: string };

const NOTE_MAX = 1000;
/** «Фокус» comes with task 050; until then the control shows it, not chosen. */
const FOCUS_READY = false;

/** The moment a set is ticked (read in event handlers only). */
const moment = () => Date.now();

/** "В прошлый раз" for an exercise picked during the workout; nothing if it cannot be had. */
const lastTimeOf = (exerciseId: string) => getLastTime(exerciseId).catch(() => null);

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * The notebook (tasks 020, 049; SPEC notebook T1–T6, app-v2 W1–W5, W10): a header with «Свернуть»,
 * the lights as a lamp, «Обзор / Фокус» and the exercises as chips; then the exercises read top
 * to bottom — the current one open, a set as planned is one tap, «Всё по плану» one tap for an
 * exercise, a number opens the edit sheet and a new weight goes on to the sets below. Replace,
 * leave out, add, reorder, sets, rest, a note, then "Записать тренировку". Kept on the device
 * after every change. A free workout starts empty.
 */
export function WorkoutNotebook({ plan, own = null, resume = false, onCollapse, onLogged }: Props) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const key = draftKey(plan, own?.sessionId);
  // The plan the cards and sets go by: the programme's session, or «моя тренировка».
  const planned = plan ?? own;
  const [saving, setSaving] = useState(false);
  const [fresh] = useState(() => notebookOf(planned, crypto.randomUUID()));
  const [draft] = useState(() => loadDraft(key));
  const [asking, setAsking] = useState(draft !== null && !resume);
  const [nb, setNb] = useState<Notebook>(() => (resume && draft ? draft : fresh));
  const [picker, setPicker] = useState<Picker | null>(null);
  const [info, setInfo] = useState<ExerciseDto | null>(null);
  const [noting, setNoting] = useState(false);
  const [rating, setRating] = useState(false);
  const [editing, setEditing] = useState<{ key: string; index: number } | null>(null);
  const [warn, setWarn] = useState<string | null>(null);
  const [mode, setMode] = useState<NotebookMode>(() => (FOCUS_READY ? loadMode() : 'overview'));
  // Opened or closed by the name; otherwise the current exercise is the open one.
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const restOn = useRestTimerOn();
  const [rest, setRest] = useState<{ key: string; index: number; since: number } | null>(null);
  const phase: Phase = plan ? phaseAt(plan.cycle, plan.userProgram.position) : 'accumulation';
  const plannedOf = (slotId: string | null) =>
    planned?.exercises.find((p) => p.sessionExerciseId === slotId) ?? null;
  const current = currentOf(nb);
  const expanded = (k: string) => open[k] ?? k === current;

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

  /** The plan's weight of the exercise as the sets hold it; null when the plan gives none. */
  const planLoadOf = (item: NotebookExercise) => {
    const p = plannedOf(item.slotId);
    return p && p.exercise.id === item.exercise.id && p.prescribedLoad != null
      ? formatKg(p.prescribedLoad, locale)
      : null;
  };

  /** W5: a weight goes on to the sets below not ticked yet, with a word about it. */
  const carry = (item: NotebookExercise, index: number, load: string) => {
    if (load.trim() === '' || carryTargets(item, index, load).length === 0) return;
    setNb((n) => carryLoad(n, item.key, index, load));
    toast(t('notebook.carried', { kg: `${item.exercise.bodyweightLoaded ? '+' : ''}${load}` }));
  };

  const tick = (exKey: string, index: number) => {
    const item = nb.exercises.find((e) => e.key === exKey);
    const set = item?.sets[index];
    if (!item || !set) return;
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
    // A set ticked off the plan's weight: that weight for the ones left (W5).
    const planLoad = planLoadOf(item);
    if (planLoad !== null && set.load !== planLoad) carry(item, index, set.load);
  };

  const tickAllOf = (exKey: string) => {
    setNb((n) => tickAll(n, exKey));
    // Done, so it folds into its line, and the next one opens (W2).
    setOpen(({ [exKey]: _, ...o }) => o);
  };

  const edited = (values: SetValues) => {
    const target = editing;
    setEditing(null);
    if (!target) return;
    const item = nb.exercises.find((e) => e.key === target.key);
    const before = item?.sets[target.index];
    if (!item || !before) return;
    setNb((n) => updateSet(n, target.key, target.index, (s) => ({ ...s, ...values })));
    if (values.load !== before.load) carry(item, target.index, values.load);
  };

  const jump = (exKey: string) => {
    setOpen((o) => ({ ...o, [exKey]: true }));
    requestAnimationFrame(() =>
      document
        .getElementById(`ex-${exKey}`)
        ?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' }),
    );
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
  const active = nb.exercises.filter((e) => !e.removed);
  const editingItem = editing ? nb.exercises.find((e) => e.key === editing.key) : null;
  const editingSet = editing && editingItem ? editingItem.sets[editing.index] : null;
  const editingPlan = editingItem ? plannedOf(editingItem.slotId) : null;
  const previousSet =
    editing && editingItem && editing.index > 0 ? editingItem.sets[editing.index - 1] : null;
  const lastSet =
    editing && editingItem?.lastTime ? lastOf(editingItem.lastTime.sets, editing.index) : null;

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-3">
        <div className="flex items-start gap-2">
          <IconButton variant="secondary" aria-label={t('notebook.collapse')} onClick={onCollapse}>
            <ChevronDown size={20} strokeWidth={2.4} aria-hidden />
          </IconButton>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <h1 className="title m-0">{plan?.sessionName ?? own?.name ?? t('notebook.free')}</h1>
            {plan && position && (
              <p className="body-sm m-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-ink-muted">
                {/* One's own programme is endless: no wave, no phase — just the week (task 038). */}
                {position.blocks === null || position.blocks === undefined ? (
                  <span>
                    {plan.userProgram.programName} · {t('week.endless', { n: position.block + 1 })}
                  </span>
                ) : (
                  <>
                    <Badge tone={phase}>{t(`phase.${phase}`)}</Badge>
                    <span>
                      {plan.userProgram.programName} ·{' '}
                      {t('week.position', {
                        block: position.block + 1,
                        week: position.week + 1,
                        total: position.weeksPerBlock,
                      })}
                    </span>
                  </>
                )}
              </p>
            )}
          </div>
          <ReadinessButton value={nb.readiness} onClick={() => setRating(true)} />
          <Menu
            trigger={
              <IconButton variant="secondary" aria-label={t('notebook.menu')}>
                <MoreHorizontal size={20} strokeWidth={2.2} aria-hidden />
              </IconButton>
            }
          >
            <MenuItem onSelect={() => setNoting(true)}>{t('notebook.note')}</MenuItem>
            {/* A free workout: keep what is in it as «моя тренировка» (task 038). */}
            {!plan && !own && active.length > 0 && (
              <MenuItem onSelect={() => setSaving(true)}>{t('saveMine.title')}</MenuItem>
            )}
            <MenuItem
              onSelect={() => {
                clearDraft(key);
                setRest(null);
                setOpen({});
                setNb(notebookOf(planned, crypto.randomUUID()));
              }}
            >
              {t('notebook.reset')}
            </MenuItem>
          </Menu>
        </div>

        <SegmentedControl
          label={t('notebook.mode')}
          value={mode}
          onChange={(m) => {
            setMode(m);
            saveMode(m);
          }}
          options={[
            { value: 'overview', label: t('notebook.overview') },
            { value: 'focus', label: t('notebook.focus'), disabled: !FOCUS_READY },
          ]}
        />

        {active.length > 0 && (
          <nav aria-label={t('notebook.exercises')}>
            {/* Scrolls on its own; the page never does sideways. */}
            <ol className="-mx-4 m-0 flex list-none gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {active.map((e) => {
                const { done, total } = progressOf(e);
                const now = e.key === current;
                return (
                  <li key={e.key} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => jump(e.key)}
                      aria-current={now ? 'step' : undefined}
                      className={cn(
                        'label inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-pill px-3 whitespace-nowrap',
                        now
                          ? 'bg-accent-soft text-ink shadow-[inset_0_0_0_1.5px_var(--accent)]'
                          : 'bg-surface-sunken text-ink-muted',
                      )}
                    >
                      <span className="max-w-36 truncate md:max-w-60">{e.exercise.name}</span>
                      {isComplete(e) ? (
                        <>
                          <Check size={16} strokeWidth={2.6} aria-hidden className="text-success" />
                          <span className="sr-only">{t('notebook.exerciseDone')}</span>
                        </>
                      ) : (
                        total > 0 && (
                          <span className="caption tabular-nums">
                            <span aria-hidden>{t('notebook.progress', { done, total })}</span>
                            <span className="sr-only">
                              {t('notebook.progressLabel', { done, total })}
                            </span>
                          </span>
                        )
                      )}
                    </button>
                  </li>
                );
              })}
            </ol>
          </nav>
        )}
      </header>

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
          <ol className="m-0 flex list-none flex-col gap-3 p-0">
            {nb.exercises.map((item, i) => (
              <NotebookExerciseCard
                key={item.key}
                item={item}
                planned={plannedOf(item.slotId)}
                phase={phase}
                isFirst={i === 0}
                isLast={i === nb.exercises.length - 1}
                current={item.key === current}
                expanded={expanded(item.key)}
                restSince={rest?.key === item.key ? { index: rest.index, since: rest.since } : null}
                onToggleExpanded={() => setOpen((o) => ({ ...o, [item.key]: !expanded(item.key) }))}
                onTick={(index) => tick(item.key, index)}
                onTickAll={() => tickAllOf(item.key)}
                onEdit={(index) => setEditing({ key: item.key, index })}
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
          exercises={active.map((e) => ({
            exercise: e.exercise,
            sets: Math.max(1, e.sets.length),
          }))}
        />
      )}

      <LogWorkoutBar
        plan={plan}
        sourceSessionId={own?.sessionId}
        notebook={nb}
        warn={warn}
        onNeedReadiness={() => {
          setWarn(t('today.needReadiness'));
          setRating(true);
        }}
        onLogged={(result, exercises) => {
          clearDraft(key);
          onLogged(result, exercises);
        }}
      />

      <EditSetSheet
        open={editingSet !== null && editingItem !== null}
        onOpenChange={(o) => !o && setEditing(null)}
        exercise={editingItem?.exercise ?? EMPTY_EXERCISE}
        index={editing?.index ?? 0}
        set={editingSet ?? { load: '', reps: 0 }}
        plan={
          editingPlan && editingItem && editingPlan.exercise.id === editingItem.exercise.id
            ? {
                load: editingPlan.needsOneRepMax ? null : (editingPlan.prescribedLoad ?? null),
                reps: editingPlan.repsMin ?? 0,
              }
            : null
        }
        previous={previousSet?.done ? previousSet : null}
        last={lastSet}
        onDone={edited}
      />

      <Sheet
        open={rating}
        onOpenChange={setRating}
        title={t('notebook.readiness')}
        closeLabel={t('week.close')}
      >
        {warn && <p className="body-sm m-0 mb-3 text-ink-muted">{warn}</p>}
        <ReadinessLights
          value={nb.readiness}
          onChange={(readiness) => {
            setNb((n) => ({ ...n, readiness }));
            setWarn(null);
            setRating(false);
          }}
        />
      </Sheet>

      <ExercisePicker
        open={picker !== null}
        onOpenChange={(o) => {
          if (!o) setPicker(null);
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

      {/* Opened by «i»: closing it returns to the notebook as it was. */}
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

/** The edit sheet stays mounted while closed; it needs some exercise to be given. */
const EMPTY_EXERCISE = {
  name: '',
  equipment: [],
  movements: [],
  primaryMuscles: [],
  bodyweightLoaded: false,
} satisfies Pick<
  ExerciseDto,
  'name' | 'equipment' | 'movements' | 'primaryMuscles' | 'bodyweightLoaded'
>;
