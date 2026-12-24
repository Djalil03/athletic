import { useEffect, useRef } from 'react';
import type { ProgramForm } from '@/entities/program';
import type { FieldErrors } from '@/shared/lib';
import { CatalogFields } from './CatalogFields';
import { HeaderFields } from './HeaderFields';
import { SessionList } from './SessionList';
import type { ExerciseOption } from './types';

interface Props {
  value: ProgramForm;
  onChange: (value: ProgramForm) => void;
  /** Field path → error code (API paths: `sessions.1.exercises.0.rules.strength.weeks.0.reps`). */
  errors: FieldErrors;
  /** Exercises a slot can use, named in the UI language. */
  exercises: ExerciseOption[];
  /**
   * Changes when a save or publication failed: the first wrong field is scrolled to and focused
   * (a session with an error has opened itself by then), task 063. Not on every edit.
   */
  focusErrorToken?: number;
}

/**
 * A whole programme template: header, sessions (drag to reorder), their exercises and a
 * progression rule per variant with a live cycle preview. Controlled and API-free, so the admin
 * area and a future user programme builder can both use it.
 */
export function ProgramEditor({ value, onChange, errors, exercises, focusErrorToken }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const seen = useRef(focusErrorToken);
  useEffect(() => {
    if (focusErrorToken === seen.current) return;
    seen.current = focusErrorToken;
    // After the render that opens the session with the error.
    const id = window.setTimeout(() => {
      const first = root.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.focus({ preventScroll: true });
      first?.scrollIntoView?.({ block: 'center' });
    }, 50);
    return () => window.clearTimeout(id);
  }, [focusErrorToken]);

  return (
    <div ref={root} className="flex flex-col gap-6">
      <HeaderFields value={value} onChange={onChange} errors={errors} />
      <CatalogFields value={value} onChange={onChange} errors={errors} />
      <SessionList value={value} onChange={onChange} errors={errors} exercises={exercises} />
    </div>
  );
}
