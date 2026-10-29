import { Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { kcalMismatch, MEASURE_KEYS, type MeasureKey } from '@athletic/core';
import { useCreateOwnFood, useUpdateOwnFood, type FoodDto } from '@/shared/api';
import { errorText, fieldErrorsOf, parseDecimal, type FieldErrors } from '@/shared/lib';
import { Button, ErrorNote, IconButton, Select, TextField } from '@/shared/ui';

const NUTRIENTS = ['kcal', 'protein', 'fat', 'carbs'] as const;
type Values = Record<(typeof NUTRIENTS)[number], string>;

/**
 * «Мой продукт» (task 044, SPEC nutrition 6): a name, the label's values per 100 g, measures if
 * wanted, and how much was eaten — created and added in one go. A label whose kcal do not
 * match its macros (±15 %) is flagged, not refused. With `editing` (058) — one's own food
 * corrected: its values in the fields, «Сохранить», no grams eaten.
 */
export function OwnFoodForm({
  initialName,
  note,
  mealTitle,
  onCreated,
  editing,
  onSaved,
  pending,
}: {
  initialName: string;
  /** Why the form is open, e.g. «Нашли …, но без КБЖУ». */
  note?: string;
  mealTitle: string;
  /** The new food and the grams eaten: the sheet adds the entry. */
  onCreated: (food: FoodDto, grams: number) => void;
  editing?: FoodDto;
  onSaved?: (food: FoodDto) => void;
  pending: boolean;
}) {
  const { t } = useTranslation();
  const create = useCreateOwnFood();
  const update = useUpdateOwnFood();
  const save = editing ? update : create;
  const [name, setName] = useState(editing?.name ?? initialName);
  const [values, setValues] = useState<Values>(() =>
    editing
      ? {
          kcal: String(editing.kcal),
          protein: String(editing.protein),
          fat: String(editing.fat),
          carbs: String(editing.carbs),
        }
      : { kcal: '', protein: '', fat: '', carbs: '' },
  );
  const [measures, setMeasures] = useState<{ key: MeasureKey; grams: string }[]>(
    () =>
      editing?.measures.map((m) => ({ key: m.key, grams: String(m.grams) })) ?? [],
  );
  const [eaten, setEaten] = useState('100');
  const [errors, setErrors] = useState<FieldErrors>({});
  const err = (path: string) => (errors[path] ? t(`fieldErrors.${errors[path]}`) : undefined);

  const n = {
    kcal: parseDecimal(values.kcal),
    protein: parseDecimal(values.protein),
    fat: parseDecimal(values.fat),
    carbs: parseDecimal(values.carbs),
  };
  const complete = NUTRIENTS.every((k) => Number.isFinite(n[k]));
  const mismatch = complete && kcalMismatch(n);
  const grams = parseDecimal(eaten);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing && !(grams > 0)) {
      setErrors({ eaten: 'not_positive' });
      return;
    }
    const data = {
      name,
      ...n,
      measures: measures.map((m) => ({ key: m.key, grams: parseDecimal(m.grams) })),
    };
    const food = await (
      editing ? update.mutateAsync({ id: editing.id, data }) : create.mutateAsync({ data })
    ).catch((error: unknown) => {
      setErrors(fieldErrorsOf(error) ?? {});
      return null;
    });
    if (!food) return;
    setErrors({});
    if (editing) onSaved?.(food);
    else onCreated(food, grams);
  };

  const unused = MEASURE_KEYS.filter((k) => !measures.some((m) => m.key === k));
  const failed = save.error && !fieldErrorsOf(save.error) ? save.error : null;
  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4 px-1 pt-1" noValidate>
      {note && <p className="body m-0">{note}</p>}
      <TextField
        label={t('addFood.name')}
        value={name}
        autoFocus={!initialName}
        onChange={(e) => setName(e.target.value)}
        error={err('name')}
        required
      />
      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="label mb-3 text-ink-muted">{t('addFood.per100Hint')}</legend>
        <div className="grid grid-cols-2 gap-3">
          {NUTRIENTS.map((k) => (
            <TextField
              key={k}
              label={t(k === 'kcal' ? 'nutrition.kcalTitle' : `nutrition.${k}`)}
              suffix={k === 'kcal' ? t('nutrition.kcal') : t('nutrition.grams')}
              numeric
              autoFocus={Boolean(initialName) && k === 'kcal'}
              value={values[k]}
              onChange={(e) => setValues((v) => ({ ...v, [k]: e.target.value }))}
              error={err(k)}
            />
          ))}
        </div>
        {mismatch && (
          <p className="body-sm m-0" role="status">
            {t('addFood.mismatch')}
          </p>
        )}
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="label mb-1 text-ink-muted">{t('addFood.measures')}</legend>
        <p className="body-sm m-0 text-ink-muted">{t('addFood.measuresHint')}</p>
        {measures.map((m, i) => (
          <div key={m.key} className="flex items-end gap-2">
            <Select
              label={t('nutrition.byMeasure')}
              hideLabel
              className="min-w-0 flex-1"
              value={m.key}
              onChange={(key) =>
                setMeasures((all) => all.map((x, j) => (j === i ? { ...x, key } : x)))
              }
              options={[m.key, ...unused].map((k) => ({
                value: k,
                label: t(`nutrition.measure.${k}`, { count: 1 }),
              }))}
            />
            <TextField
              className="w-32"
              label={t('addFood.measureGrams')}
              suffix={t('nutrition.grams')}
              numeric
              value={m.grams}
              onChange={(e) =>
                setMeasures((all) =>
                  all.map((x, j) => (j === i ? { ...x, grams: e.target.value } : x)),
                )
              }
              error={err(`measures.${String(i)}.grams`)}
            />
            <IconButton
              className="mb-1.5"
              aria-label={t('addFood.removeMeasure')}
              onClick={() => setMeasures((all) => all.filter((_, j) => j !== i))}
            >
              <X size={18} strokeWidth={2.2} aria-hidden />
            </IconButton>
          </div>
        ))}
        {unused.length > 0 && (
          <Button
            className="self-start"
            onClick={() => setMeasures((all) => [...all, { key: unused[0], grams: '' }])}
          >
            <Plus size={18} strokeWidth={2.4} aria-hidden />
            {t('addFood.addMeasure')}
          </Button>
        )}
      </fieldset>

      {!editing && (
        <TextField
          label={t('addFood.eaten')}
          suffix={t('nutrition.grams')}
          numeric
          value={eaten}
          onChange={(e) => setEaten(e.target.value)}
          error={err('eaten')}
        />
      )}
      {failed ? <ErrorNote>{errorText(t, failed)}</ErrorNote> : null}
      <Button type="submit" variant="primary" size="lg" block loading={save.isPending || pending}>
        {editing ? t('addFood.save') : `${t('addFood.createAndAdd')} · ${mealTitle}`}
      </Button>
    </form>
  );
}
