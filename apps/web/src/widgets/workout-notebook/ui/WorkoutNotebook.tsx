import {
  lastTime as lastOf,
  loadStep,
  restTarget as restTargetOf,
  restToStore,
  warmupSets,
  type Equipment,
} from '@athletic/core';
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
import { Check, ChevronDown, ChevronLeft, ChevronRight, MoreHorizontal, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { phaseAt, type Phase } from '@/entities/cycle';
import {
  addExercise,
  addSet,
  carryLoad,
  carryTargets,
  currentOf,
  firstBlocked,
  isComplete,
  isTouched,
  move,
  nextUndone,
  notebookOf,
  progressOf,
  recordOf,
  removeSet,
  reorder,
  replaceExercise,
  setRemoved,
  setRestTarget,
  setWarmup,
  tickAll,
  tickBlock,
  toggleSet,
  toggleWarmup,
  updateSet,
  type Notebook,
  type NotebookExercise,
  type TickBlock,
} from '@/entities/workout';
import { ExerciseCardSheet } from '@/entities/exercise';
import { EditSetSheet, type SetValues } from '@/features/edit-set';
import { ExercisePicker, OwnExerciseActions } from '@/features/pick-exercise';
import { LogWorkoutBar, type LoggedExercises } from '@/features/log-workout';
import { ReadinessButton, ReadinessLights } from '@/features/rate-readiness';
import { RestBar, useRestTimerOn } from '@/features/rest-timer';
import {
  clearDraft,
  draftKey,
  draftRest,
  loadDraft,
  ResumeDraftCard,
  saveDraft,
} from '@/features/workout-draft';
import { SaveMyWorkoutSheet } from '@/features/save-my-workout';
import {
  getLastTime,
  useGetMe,
  type ExerciseDto,
  type MyWorkoutPlanDto,
  type TodayDto,
  type WorkoutResultDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, formatKg, localIsoDate, parseDecimal } from '@/shared/lib';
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
import { planFor } from '../lib/plan';
import { ExerciseMenu, type ExerciseMenuActions } from './ExerciseMenu';
import { FocusView, focusSetOf } from './FocusView';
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
/** The API takes weights up to 1000 kg and reps up to 50 a set. */
const LOAD_MAX = 1000;
const REPS_MAX = 50;
/** After the last set of an exercise in «Фокус», the next one comes this much later (W3). */
const NEXT_DELAY_MS = 600;
/** Reps a set is reckoned by when the plan gives none (the rest target of an added exercise). */
const OWN_REPS = 10;

/** Arrow keys in these are theirs, not the screen's (the mode switch, menus, sheets, fields). */
const OWN_ARROWS = 'input, textarea, select, [role="radiogroup"], [role="menu"], [role="dialog"]';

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
 * leave out, add, reorder, sets, rest, a note, then "Записать тренировку". «Фокус» (050) shows one
 * exercise and one set at a time with «Сделал»; the rest bar runs over the button in both, and a
 * set over the best estimate is a record. Kept on the device after every change. A free workout
 * starts empty.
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
  // Begun on an earlier day: asked about even when «Продолжить» was chosen (SPEC app-v2 7).
  const [stale] = useState(
    () =>
      draft?.startedAt !== undefined && localIsoDate(new Date(draft.startedAt)) < localIsoDate(),
  );
  const [asking, setAsking] = useState(draft !== null && (!resume || stale));
  const [nb, setNb] = useState<Notebook>(() => (resume && draft && !stale ? draft : fresh));
  const [picker, setPicker] = useState<Picker | null>(null);
  const [info, setInfo] = useState<ExerciseDto | null>(null);
  const [noting, setNoting] = useState(false);
  const [rating, setRating] = useState(false);
  // `ask`: a tick was refused for this (task 061) — the sheet asks for it and ticks the set after.
  const [editing, setEditing] = useState<{
    key: string;
    index: number;
    ask?: TickBlock;
  } | null>(null);
  const [warn, setWarn] = useState<string | null>(null);
  const [mode, setMode] = useState<NotebookMode>(loadMode);
  // «Фокус» is on this exercise; null — the current one.
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [restHidden, setRestHidden] = useState(false);
  // One record toast per exercise in a workout (W8).
  const recorded = useRef(new Set<string>());
  const advance = useRef<number | null>(null);
  const me = useGetMe({ query: { staleTime: 5 * 60_000 } });
  // Opened or closed by the name; otherwise the current exercise is the open one.
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const restOn = useRestTimerOn();
  // A reload in the middle of a rest goes on with it (task 058).
  const [rest, setRest] = useState<{ key: string; index: number; since: number } | null>(() =>
    resume && draft && !stale ? draftRest(draft) : null,
  );
  const phase: Phase = plan ? phaseAt(plan.cycle, plan.userProgram.position) : 'accumulation';
  const plannedOf = (slotId: string | null) =>
    planned?.exercises.find((p) => p.sessionExerciseId === slotId) ?? null;
  const current = currentOf(nb);
  const expanded = (k: string) => open[k] ?? k === current;
  const bodyweight = plan?.bodyweightKg ?? own?.bodyweightKg ?? null;
  const planOf = (item: NotebookExercise) => planFor(item, plannedOf(item.slotId));
  const recordFor = (item: NotebookExercise) =>
    recordOf(item, planOf(item)?.bestOneRepMaxBefore, bodyweight);
  /** The rest target of the exercise (W7): chosen in «⋯», the plan's, or by its kind. */
  const restTargetFor = (item: NotebookExercise) =>
    item.restTarget ??
    planOf(item)?.restTarget ??
    restTargetOf({ mechanic: item.exercise.mechanic ?? null }, item.sets[0]?.reps || OWN_REPS);
  const stepFor = (item: NotebookExercise) =>
    loadStep(item.exercise, { dumbbellStep: me.data?.dumbbellStep ?? 2 });

  // «Фокус» on an exercise still there; otherwise the current one, or the first.
  const active = nb.exercises.filter((e) => !e.removed);
  const focused =
    active.find((e) => e.key === focusKey) ??
    active.find((e) => e.key === current) ??
    active[0] ??
    null;
  const focusIndex = focused ? active.indexOf(focused) : -1;
  const goFocus = (delta: -1 | 1) => {
    const target = active[focusIndex + delta];
    if (target) setFocusKey(target.key);
  };
  const goFocusRef = useRef(goFocus);
  // The latest one for the key handler below, set after each render.
  useEffect(() => {
    goFocusRef.current = goFocus;
  });
  useEffect(() => {
    if (mode !== 'focus') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if ((e.target as HTMLElement | null)?.closest?.(OWN_ARROWS)) return;
      e.preventDefault();
      goFocusRef.current(e.key === 'ArrowLeft' ? -1 : 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode]);
  useEffect(
    () => () => {
      if (advance.current !== null) window.clearTimeout(advance.current);
    },
    [],
  );

  // The draft after every change, once something happened (an untouched plan is no draft).
  useEffect(() => {
    if (!asking && isTouched(nb, fresh))
      saveDraft(key, {
        ...nb,
        rest: rest ? { exerciseKey: rest.key, index: rest.index, since: rest.since } : undefined,
      });
  }, [nb, rest, asking, fresh, key]);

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

  /** W8: a toast the first time an exercise's sets make a record in this workout. */
  const announce = (before: NotebookExercise, after: NotebookExercise | undefined) => {
    const value = after ? recordFor(after) : null;
    if (!after || value === null || recorded.current.has(after.key) || recordFor(before) !== null)
      return;
    recorded.current.add(after.key);
    toast(t('notebook.recordToast', { kg: formatKg(value, locale) }));
  };

  /**
   * The tick of a set. `values` are what the sheet just asked for (task 061): they go into the
   * set first. A set with no weight (where one is needed) or no reps is not ticked: the sheet
   * opens on what it lacks.
   */
  const tick = (exKey: string, index: number, values?: SetValues) => {
    const item = nb.exercises.find((e) => e.key === exKey);
    const current = item?.sets[index];
    if (!item || !current) return;
    const set = values ? { ...current, ...values } : current;
    const withValues = (n: Notebook) =>
      values ? updateSet(n, exKey, index, (s) => ({ ...s, ...values })) : n;
    const now = moment();
    if (set.done) {
      setNb((n) => toggleSet(n, exKey, index, null));
      if (rest?.key === exKey && rest.index === index) setRest(null);
      return;
    }
    const block = tickBlock(item, set, index);
    if (block) {
      setNb(withValues);
      setEditing({ key: exKey, index, ask: block });
      return;
    }
    // The rest since the last ticked set goes with this one (T4); the clock starts again here.
    const seconds = restOn && rest ? restToStore((now - rest.since) / 1000) : null;
    setNb((n) => toggleSet(withValues(n), exKey, index, seconds));
    setRest(restOn ? { key: exKey, index, since: now } : null);
    setRestHidden(false);
    const after = toggleSet(withValues(nb), exKey, index, seconds);
    const afterItem = after.exercises.find((e) => e.key === exKey);
    announce(item, afterItem);
    // «Фокус»: the exercise done, the next one not done comes after a moment (W3).
    if (mode === 'focus' && afterItem && isComplete(afterItem)) {
      const next = nextUndone(after, exKey);
      if (advance.current !== null) window.clearTimeout(advance.current);
      if (next)
        advance.current = window.setTimeout(() => {
          advance.current = null;
          setFocusKey(next);
        }, NEXT_DELAY_MS);
    }
    // A set ticked off the plan's weight: that weight for the ones left (W5).
    const planLoad = planLoadOf(item);
    if (planLoad !== null && set.load !== planLoad) carry(item, index, set.load);
  };

  const tickAllOf = (exKey: string) => {
    const item = nb.exercises.find((e) => e.key === exKey);
    const after = tickAll(nb, exKey);
    if (item)
      announce(
        item,
        after.exercises.find((e) => e.key === exKey),
      );
    setNb((n) => tickAll(n, exKey));
    // A set still lacking a weight or reps (task 061): the rest are ticked; this one is asked for.
    const afterItem = after.exercises.find((e) => e.key === exKey);
    const blocked = afterItem ? firstBlocked(afterItem) : null;
    if (blocked) {
      setOpen((o) => ({ ...o, [exKey]: true }));
      setEditing({ key: exKey, index: blocked.index, ask: blocked.block });
      return;
    }
    if (mode === 'focus') {
      const next = nextUndone(after, exKey);
      if (next) setFocusKey(next);
    }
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
    // Opened by a refused tick: the set is ticked with what was asked for.
    if (target.ask) {
      tick(target.key, target.index, values);
      return;
    }
    setNb((n) => updateSet(n, target.key, target.index, (s) => ({ ...s, ...values })));
    if (values.load !== before.load) carry(item, target.index, values.load);
    if (before.done)
      announce(
        item,
        updateSet(nb, target.key, target.index, (s) => ({ ...s, ...values })).exercises.find(
          (e) => e.key === target.key,
        ),
      );
  };

  /** «Фокус»: a big number dragged by steps (W3); a new weight goes on to the sets below. */
  const scrub = (item: NotebookExercise, index: number, field: 'load' | 'reps', steps: number) => {
    const set = item.sets[index];
    if (!set) return;
    if (field === 'reps') {
      const reps = Math.min(REPS_MAX, Math.max(0, set.reps + steps));
      setNb((n) => updateSet(n, item.key, index, (s) => ({ ...s, reps })));
      return;
    }
    const step = stepFor(item);
    const typed = parseDecimal(set.load);
    const base = Number.isNaN(typed) ? (planOf(item)?.prescribedLoad ?? 0) : typed;
    const value = Math.min(LOAD_MAX, Math.max(0, Math.round((base + steps * step) / step) * step));
    const load = formatKg(value, locale);
    setNb((n) =>
      carryLoad(
        updateSet(n, item.key, index, (s) => ({ ...s, load })),
        item.key,
        index,
        load,
      ),
    );
  };

  const actionsFor = (item: NotebookExercise): ExerciseMenuActions => ({
    onReplace: () => setPicker({ mode: 'replace', key: item.key }),
    onRemove: () => setNb((n) => setRemoved(n, item.key, true)),
    onAddSet: () => setNb((n) => addSet(n, item.key)),
    onRemoveLastSet: () => setNb((n) => removeSet(n, item.key, item.sets.length - 1)),
    onMove: (delta) => setNb((n) => move(n, item.key, delta)),
    onRestTarget: (seconds) => setNb((n) => setRestTarget(n, item.key, seconds)),
    warmup: warmupAction(item),
  });

  /** «Добавить разминку» from the working weight (core warmupSets), «Убрать» once there is one. */
  const warmupAction = (item: NotebookExercise): ExerciseMenuActions['warmup'] => {
    if ((item.warmup?.length ?? 0) > 0)
      return { kind: 'remove', run: () => setNb((n) => setWarmup(n, item.key, [])) };
    const typed = parseDecimal(item.sets.find((s) => s.load.trim() !== '')?.load ?? '');
    const load = Number.isNaN(typed) ? (planOf(item)?.prescribedLoad ?? null) : typed;
    if (load === null || load <= 0) return null;
    const sets = warmupSets({
      equipment: item.exercise.equipment as Equipment[],
      bodyweightLoaded: item.exercise.bodyweightLoaded,
      load,
      step: stepFor(item),
    });
    return sets.length > 0
      ? { kind: 'add', run: () => setNb((n) => setWarmup(n, item.key, sets)) }
      : null;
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
        yesterday={stale}
        onContinue={() => {
          setNb(draft);
          setRest(draftRest(draft));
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
  const restItem = rest ? nb.exercises.find((e) => e.key === rest.key) : null;
  // «дальше …» only when the next set is another exercise's (W7).
  const restNext =
    restItem && rest && !restItem.sets.some((x) => !x.done)
      ? (nb.exercises.find((e) => e.key === nextUndone(nb, rest.key))?.exercise.name ?? null)
      : null;
  const restBar =
    restOn && rest && restItem && !restHidden ? (
      <RestBar
        key={rest.since}
        since={rest.since}
        target={restTargetFor(restItem)}
        next={restNext}
        onHide={() => setRestHidden(true)}
      />
    ) : null;
  const focusedSet = focused ? focused.sets[focusSetOf(focused)] : undefined;
  const focusedNeedsLoad =
    Boolean(focused && planOf(focused)?.pickWeight) && focusedSet?.load.trim() === '';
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
            { value: 'focus', label: t('notebook.focus') },
          ]}
        />

        {active.length > 0 && (
          <nav aria-label={t('notebook.exercises')}>
            {/* Scrolls on its own; the page never does sideways. */}
            <ol className="relative -mx-4 m-0 flex list-none gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {active.map((e) => {
                const { done, total } = progressOf(e);
                // The chip of what is in front: the current one, or «Фокус»'s.
                const now = e.key === (mode === 'focus' ? focused?.key : current);
                return (
                  <li key={e.key} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => (mode === 'focus' ? setFocusKey(e.key) : jump(e.key))}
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

      {mode === 'focus' ? (
        focused && (
          <FocusView
            key={focused.key}
            item={focused}
            planned={plannedOf(focused.slotId)}
            phase={phase}
            record={recordFor(focused)}
            next={
              active[focusIndex + 1]
                ? {
                    item: active[focusIndex + 1],
                    planned: plannedOf(active[focusIndex + 1].slotId),
                  }
                : null
            }
            onSteps={(index, field, steps) => scrub(focused, index, field, steps)}
            onEdit={(index) => setEditing({ key: focused.key, index })}
            onTickWarmup={(index) => setNb((n) => toggleWarmup(n, focused.key, index))}
            onTickAll={() => tickAllOf(focused.key)}
            onReplace={() => setPicker({ mode: 'replace', key: focused.key })}
            onInfo={() => setInfo(focused.exercise)}
            onNext={() => goFocus(1)}
            onPrev={() => goFocus(-1)}
            onGoNext={() => goFocus(1)}
            menu={
              <ExerciseMenu
                name={focused.exercise.name}
                hasSets={focused.sets.length > 0}
                isFirst={focusIndex === 0}
                isLast={focusIndex === active.length - 1}
                restTarget={restTargetFor(focused)}
                actions={actionsFor(focused)}
              />
            }
          />
        )
      ) : (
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
                  record={recordFor(item)}
                  restTarget={restTargetFor(item)}
                  onToggleExpanded={() =>
                    setOpen((o) => ({ ...o, [item.key]: !expanded(item.key) }))
                  }
                  onTick={(index) => tick(item.key, index)}
                  onTickWarmup={(index) => setNb((n) => toggleWarmup(n, item.key, index))}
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
                  actions={actionsFor(item)}
                  onRestore={() => setNb((n) => setRemoved(n, item.key, false))}
                  onInfo={() => setInfo(item.exercise)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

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
        quiet={mode === 'focus' && active.some((e) => e.sets.some((x) => !x.done))}
        extra={
          <>
            {restBar}
            {mode === 'focus' && focused && (
              <div className="flex items-center gap-2">
                <IconButton
                  variant="secondary"
                  className="size-14"
                  aria-label={t('focus.prev')}
                  disabled={focusIndex <= 0}
                  onClick={() => goFocus(-1)}
                >
                  <ChevronLeft size={24} strokeWidth={2.4} aria-hidden />
                </IconButton>
                <Button
                  variant="primary"
                  size="lg"
                  className="flex-1"
                  disabled={!focusedSet || focusedSet.done || focusedNeedsLoad}
                  onClick={() => tick(focused.key, focusSetOf(focused))}
                >
                  {t('focus.done')}
                </Button>
                <IconButton
                  variant="secondary"
                  className="size-14"
                  aria-label={t('focus.nextExercise')}
                  disabled={focusIndex >= active.length - 1}
                  onClick={() => goFocus(1)}
                >
                  <ChevronRight size={24} strokeWidth={2.4} aria-hidden />
                </IconButton>
              </div>
            )}
          </>
        }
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
        ask={editing?.ask ?? null}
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
            : t('notebook.addExerciseTitle')
        }
        alternatives={replacingPlan ? [replacingPlan.exercise, ...replacingPlan.alternatives] : []}
        exclude={replacing ? [replacing.exercise.id] : []}
        similarTo={replacing?.exercise.id}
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
