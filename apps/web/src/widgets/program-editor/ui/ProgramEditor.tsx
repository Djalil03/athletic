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
}

/**
 * A whole programme template: header, sessions (drag to reorder), their exercises and a
 * progression rule per variant with a live cycle preview. Controlled and API-free, so the admin
 * area and a future user programme builder can both use it.
 */
export function ProgramEditor({ value, onChange, errors, exercises }: Props) {
  return (
    <div className="flex flex-col gap-6">
      <HeaderFields value={value} onChange={onChange} errors={errors} />
      <CatalogFields value={value} onChange={onChange} errors={errors} />
      <SessionList value={value} onChange={onChange} errors={errors} exercises={exercises} />
    </div>
  );
}
