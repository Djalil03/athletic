import { EQUIPMENT, PROGRAM_GOALS, PROGRAM_LEVELS } from '@athletic/core';
import { useTranslation } from 'react-i18next';
import type { ProgramForm } from '@/entities/program';
import type { FieldErrors } from '@/shared/lib';
import { ChipSelect, Field, SelectField, TranslatedField } from '@/shared/ui';
import { useFieldMessages } from '../lib/errors';

interface Props {
  value: ProgramForm;
  onChange: (value: ProgramForm) => void;
  errors: FieldErrors;
}

const DAYS = ['1', '2', '3', '4', '5', '6', '7'] as const;

/**
 * What the catalogue card and the pick read (task 033): goal, level, the ways by days a week,
 * how long a session takes, what the gym needs, «подходит, если…». Publishing needs the first
 * three.
 */
export function CatalogFields({ value: f, onChange, errors }: Props) {
  const { t } = useTranslation();
  const { msg, perLocale } = useFieldMessages(errors);
  const set = <K extends keyof ProgramForm>(key: K, v: ProgramForm[K]) =>
    onChange({ ...f, [key]: v });
  const firstOf = (path: string, n: number) =>
    msg(path) ?? Array.from({ length: n }, (_, i) => msg(`${path}.${String(i)}`)).find(Boolean);

  return (
    <section className="flex flex-col gap-5 rounded-3xl bg-surface p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h3 className="heading">{t('programForm.catalog')}</h3>
        <p className="text-sm text-ink-muted">{t('programForm.catalogHint')}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <SelectField
          label={t('programForm.goal')}
          value={f.goal ?? ''}
          onChange={(e) => set('goal', (e.target.value || null) as ProgramForm['goal'])}
          error={msg('goal')}
        >
          <option value="">{t('programForm.notSet')}</option>
          {PROGRAM_GOALS.map((g) => (
            <option key={g} value={g}>
              {t(`programs.goal.${g}`)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label={t('programForm.level')}
          value={f.level ?? ''}
          onChange={(e) => set('level', (e.target.value || null) as ProgramForm['level'])}
          error={msg('level')}
        >
          <option value="">{t('programForm.notSet')}</option>
          {PROGRAM_LEVELS.map((l) => (
            <option key={l} value={l}>
              {t(`programs.level.${l}`)}
            </option>
          ))}
        </SelectField>
        <Field
          label={t('programForm.sessionMinutes')}
          type="number"
          inputMode="numeric"
          min={10}
          max={240}
          value={f.sessionMinutes === null ? '' : String(f.sessionMinutes)}
          onChange={(e) =>
            set('sessionMinutes', e.target.value.trim() === '' ? null : Number(e.target.value))
          }
          error={msg('sessionMinutes')}
        />
      </div>
      <ChipSelect
        label={t('programForm.days')}
        groups={[{ options: DAYS.map((d) => ({ value: d, label: d })) }]}
        value={f.daysPerWeek.map(String)}
        onChange={(days) =>
          set(
            'daysPerWeek',
            days.map(Number).sort((a, b) => a - b),
          )
        }
        error={firstOf('daysPerWeek', f.daysPerWeek.length)}
      />
      <p className="-mt-3 text-xs text-ink-muted">{t('programForm.daysHint')}</p>
      <ChipSelect
        label={t('programForm.equipment')}
        groups={[
          { options: EQUIPMENT.map((e) => ({ value: e, label: t(`catalog.equipment.${e}`) })) },
        ]}
        value={f.equipment}
        onChange={(equipment) =>
          set(
            'equipment',
            EQUIPMENT.filter((e) => equipment.includes(e)),
          )
        }
        error={firstOf('equipment', f.equipment.length)}
      />
      <TranslatedField
        label={t('programForm.fitsIf')}
        value={f.fitsIf}
        onChange={(v) => set('fitsIf', v)}
        errors={perLocale('fitsIf')}
        maxLength={400}
      />
    </section>
  );
}
