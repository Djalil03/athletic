import {
  closestCenter,
  DndContext,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type UniqueIdentifier,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  errorsUnder,
  newSession,
  newSlot,
  reviewedSlotUids,
  type ProgramForm,
  type SessionForm,
} from '@/entities/program';
import { currentLocale } from '@/shared/i18n';
import { pickText, type FieldErrors } from '@/shared/lib';
import { Button, Field, FieldError, TranslatedField } from '@/shared/ui';
import { useFieldMessages } from '../lib/errors';
import { ChevronDown, ChevronUp, Cross, Grip } from './icons';
import { SlotEditor } from './SlotEditor';
import type { ExerciseOption } from './types';

const reducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Props {
  value: ProgramForm;
  onChange: (value: ProgramForm) => void;
  errors: FieldErrors;
  exercises: ExerciseOption[];
}

/**
 * The week's sessions in order: drag a card by its handle, or use the up / down buttons
 * (the keyboard and screen-reader way — dnd-kit's keyboard sorting misbehaves on cards this tall).
 */
export function SessionList({ value: f, onChange, errors, exercises }: Props) {
  const { t } = useTranslation();
  const { msg } = useFieldMessages(errors);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
  );
  const keyOf = (id: UniqueIdentifier) => f.sessions.find((s) => s.uid === id)?.key ?? '';
  const announcements: Announcements = {
    onDragStart: ({ active }) => t('programForm.dndPicked', { key: keyOf(active.id) }),
    onDragOver: ({ active, over }) =>
      over ? t('programForm.dndOver', { key: keyOf(active.id), over: keyOf(over.id) }) : undefined,
    onDragEnd: ({ active }) => t('programForm.dndDropped', { key: keyOf(active.id) }),
    onDragCancel: () => t('programForm.dndCancelled'),
  };
  const setSessions = (sessions: SessionForm[]) => onChange({ ...f, sessions });

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = f.sessions.findIndex((s) => s.uid === active.id);
    const to = f.sessions.findIndex((s) => s.uid === over.id);
    setSessions(arrayMove(f.sessions, from, to));
  };

  const freeKey = () => {
    const keys = new Set(f.sessions.map((s) => s.key));
    for (let n = f.sessions.length + 1; ; n++)
      if (!keys.has(`s${String(n)}`)) return `s${String(n)}`;
  };

  return (
    <section className="flex flex-col gap-4">
      <h3 className="heading">{t('programForm.sessions')}</h3>
      <FieldError>{msg('sessions')}</FieldError>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={onDragEnd}
        accessibility={{ announcements }}
      >
        <SortableContext
          items={f.sessions.map((s) => s.uid)}
          strategy={verticalListSortingStrategy}
        >
          <ol className="flex flex-col gap-4">
            {f.sessions.map((s, i) => (
              <SessionCard
                key={s.uid}
                index={i}
                value={s}
                program={f}
                exercises={exercises}
                errors={errorsUnder(errors, `sessions.${String(i)}`)}
                onChange={(next) => setSessions(f.sessions.map((x, j) => (j === i ? next : x)))}
                onRemove={() => setSessions(f.sessions.filter((_, j) => j !== i))}
                onMove={(delta) => setSessions(arrayMove(f.sessions, i, i + delta))}
                isFirst={i === 0}
                isLast={i === f.sessions.length - 1}
                startOpen={f.sessions.length <= 1}
              />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      <Button
        type="button"
        variant="secondary"
        className="self-start"
        onClick={() => setSessions([...f.sessions, newSession(freeKey())])}
      >
        {t('programForm.addSession')}
      </Button>
    </section>
  );
}

function SessionCard({
  index,
  value: s,
  program,
  exercises,
  errors,
  onChange,
  onRemove,
  onMove,
  isFirst,
  isLast,
  startOpen,
}: {
  index: number;
  value: SessionForm;
  program: ProgramForm;
  exercises: ExerciseOption[];
  errors: FieldErrors;
  onChange: (s: SessionForm) => void;
  onRemove: () => void;
  onMove: (delta: -1 | 1) => void;
  isFirst: boolean;
  isLast: boolean;
  /** A lone session is open; with several, each is a row until opened (task 063). */
  startOpen: boolean;
}) {
  const { t } = useTranslation();
  const { msg, perLocale } = useFieldMessages(errors);
  // One that has just been added is open; one with an error opens by itself.
  const [open, setOpen] = useState(startOpen || (s.id === null && s.exercises.length === 0));
  const failed = Object.keys(errors).length > 0;
  // Adjusting state while rendering (not in an effect): opens once when the errors appear.
  const [wasFailed, setWasFailed] = useState(false);
  if (failed !== wasFailed) {
    setWasFailed(failed);
    if (failed) setOpen(true);
  }
  const sets = s.exercises.reduce(
    (sum, e) => sum + ((Object.values(e.rules)[0] as { sets?: number } | undefined)?.sets ?? 0),
    0,
  );
  const title = pickText(s.name, currentLocale()) || s.key;
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: s.uid });
  const setSlots = (exercisesNext: SessionForm['exercises']) =>
    onChange({ ...s, exercises: exercisesNext });
  const shape = { blocks: program.blocks, weeksPerBlock: program.weeksPerBlock };
  // Per variant, the slots its wave review covers (the API's choice, from core).
  const reviewed = program.variants.map((v) => ({ v, uids: reviewedSlotUids(program, v) }));
  const iconButton =
    'grid size-10 place-items-center rounded-xl text-ink-muted hover:bg-surface-sunken hover:text-ink disabled:opacity-30';

  return (
    <li
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(transform),
        transition: reducedMotion() ? undefined : transition,
      }}
      className={`flex flex-col gap-4 rounded-3xl bg-surface p-4 sm:p-5 ${isDragging ? 'relative z-10 shadow-lg' : ''}`}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${s.uid}-body`}
          onClick={() => setOpen(!open)}
          className="flex min-h-10 min-w-0 flex-1 items-center gap-3 rounded-xl text-left"
        >
          <span aria-hidden className="text-ink-muted">
            {open ? <ChevronUp /> : <ChevronDown />}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="heading truncate">{title}</span>
            <span className="body-sm text-ink-muted">
              {t('programForm.sessionSummary', { exercises: s.exercises.length, sets })}
            </span>
          </span>
          {failed && (
            <span className="inline-flex h-7 items-center rounded-pill bg-surface-sunken px-3 text-[13px] font-semibold text-danger">
              {t('programForm.sessionHasErrors')}
            </span>
          )}
        </button>
      </div>
      <div id={`${s.uid}-body`} hidden={!open} className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <button
            type="button"
            ref={setActivatorNodeRef}
            aria-label={t('programForm.dragSession')}
            className="mt-8 grid size-10 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-ink-muted hover:bg-surface-sunken hover:text-ink active:cursor-grabbing"
            {...attributes}
            {...listeners}
            // Pointer and touch only; the keyboard way is the up / down buttons.
            tabIndex={-1}
          >
            <Grip />
          </button>
          <div className="grid min-w-0 flex-1 gap-3 sm:grid-cols-[8rem_minmax(0,1fr)]">
            <Field
              label={t('programForm.sessionKey')}
              value={s.key}
              onChange={(e) => onChange({ ...s, key: e.target.value })}
              error={msg('key')}
              spellCheck={false}
            />
            <TranslatedField
              label={t('programForm.sessionName')}
              value={s.name}
              onChange={(name) => onChange({ ...s, name })}
              errors={perLocale('name')}
              maxLength={120}
            />
          </div>
          <div className="mt-7 flex shrink-0 flex-col sm:flex-row">
            <button
              type="button"
              aria-label={t('programForm.moveSessionUp')}
              disabled={isFirst}
              onClick={() => onMove(-1)}
              className={iconButton}
            >
              <ChevronUp />
            </button>
            <button
              type="button"
              aria-label={t('programForm.moveSessionDown')}
              disabled={isLast}
              onClick={() => onMove(1)}
              className={iconButton}
            >
              <ChevronDown />
            </button>
            <button
              type="button"
              aria-label={t('programForm.removeSession')}
              onClick={onRemove}
              className={iconButton}
            >
              <Cross />
            </button>
          </div>
        </div>
        <p className="sr-only">{t('programForm.session', { n: index + 1 })}</p>

        <div className="flex flex-col gap-3">
          {s.exercises.map((slot, i) => (
            <SlotEditor
              key={slot.uid}
              index={i}
              value={slot}
              variants={program.variants}
              progression={program.progression}
              reviewedIn={reviewed.filter((r) => r.uids.has(slot.uid)).map((r) => r.v)}
              shape={shape}
              exercises={exercises}
              errors={errorsUnder(errors, `exercises.${String(i)}`)}
              isFirst={i === 0}
              isLast={i === s.exercises.length - 1}
              onChange={(next) => setSlots(s.exercises.map((x, j) => (j === i ? next : x)))}
              onRemove={() => setSlots(s.exercises.filter((_, j) => j !== i))}
              onMove={(delta) => setSlots(arrayMove(s.exercises, i, i + delta))}
            />
          ))}
          <FieldError>{msg('exercises')}</FieldError>
          <Button
            type="button"
            variant="secondary"
            className="self-start"
            onClick={() => setSlots([...s.exercises, newSlot(program.variants, '')])}
          >
            {t('programForm.addExercise')}
          </Button>
        </div>
      </div>
    </li>
  );
}
