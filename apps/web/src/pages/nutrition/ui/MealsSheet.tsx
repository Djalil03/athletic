import { useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DIARY_LIMITS } from '@athletic/core';
import { invalidateDiary, mealTitle } from '@/entities/nutrition';
import { useSaveMealList, type MealDto } from '@/shared/api';
import { errorText, fieldErrorsOf, type FieldErrors } from '@/shared/lib';
import { Button, ErrorNote, IconButton, Sheet, TextField, toast } from '@/shared/ui';

interface Row {
  /** null: a new meal. */
  id: string | null;
  key: MealDto['key'];
  name: string;
  /** A stable React key for new rows. */
  rowKey: string;
}

let fresh = 0;
const rowsOf = (meals: MealDto[]): Row[] =>
  meals
    .filter((m) => !m.hidden)
    .map((m) => ({ id: m.id, key: m.key, name: m.name ?? '', rowKey: m.id }));

/**
 * «Приёмы пищи» (task 043): rename, reorder, add, remove — up to 8 shown. A default meal with
 * an empty name keeps its translated one; a removed meal with entries is kept hidden (042).
 */
export function MealsSheet({
  meals,
  open,
  onOpenChange,
}: {
  meals: MealDto[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const save = useSaveMealList();
  const [rows, setRows] = useState(() => rowsOf(meals));
  const [errors, setErrors] = useState<FieldErrors>({});

  const move = (i: number, by: -1 | 1) =>
    setRows((all) => {
      const next = [...all];
      const [row] = next.splice(i, 1);
      next.splice(i + by, 0, row);
      return next;
    });
  const rename = (i: number, name: string) =>
    setRows((all) => all.map((r, j) => (j === i ? { ...r, name } : r)));

  const submit = async () => {
    const res = await save
      .mutateAsync({
        data: {
          meals: rows.map((r) => ({
            ...(r.id && { id: r.id }),
            name: r.name.trim() || null,
          })),
        },
      })
      .catch((e: unknown) => {
        setErrors(fieldErrorsOf(e) ?? {});
        return null;
      });
    if (!res) return;
    await invalidateDiary(qc);
    toast(t('nutrition.mealsSaved'));
    onOpenChange(false);
  };

  const generic = save.error && !fieldErrorsOf(save.error) ? save.error : null;
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('nutrition.mealsTitle')}
      description={t('nutrition.mealsHint')}
      closeLabel={t('nutrition.cancel')}
      footer={
        <Button
          variant="primary"
          size="lg"
          block
          loading={save.isPending}
          onClick={() => void submit()}
        >
          {t('nutrition.save')}
        </Button>
      }
    >
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {rows.map((r, i) => {
          const shown =
            r.name.trim() || mealTitle({ key: r.key, name: null }, t) || t('nutrition.newMeal');
          const error = errors[`meals.${String(i)}.name`] ?? errors[`meals.${String(i)}.id`];
          return (
            <li key={r.rowKey} className="flex items-end gap-1">
              <TextField
                className="flex-1"
                label={t('nutrition.mealName')}
                aria-label={`${t('nutrition.mealName')}: ${shown}`}
                placeholder={
                  r.key ? mealTitle({ key: r.key, name: null }, t) : t('nutrition.newMeal')
                }
                maxLength={DIARY_LIMITS.mealName}
                value={r.name}
                onChange={(e) => rename(i, e.target.value)}
                error={error ? t(`fieldErrors.${error}`) : undefined}
              />
              <div className="mb-1.5 flex">
                <IconButton
                  aria-label={t('nutrition.moveUp', { meal: shown })}
                  disabled={i === 0}
                  onClick={() => move(i, -1)}
                >
                  <ArrowUp size={18} strokeWidth={2.2} aria-hidden />
                </IconButton>
                <IconButton
                  aria-label={t('nutrition.moveDown', { meal: shown })}
                  disabled={i === rows.length - 1}
                  onClick={() => move(i, 1)}
                >
                  <ArrowDown size={18} strokeWidth={2.2} aria-hidden />
                </IconButton>
                <IconButton
                  aria-label={t('nutrition.removeMeal', { meal: shown })}
                  disabled={rows.length === 1}
                  onClick={() => setRows((all) => all.filter((_, j) => j !== i))}
                >
                  <X size={18} strokeWidth={2.2} aria-hidden />
                </IconButton>
              </div>
            </li>
          );
        })}
      </ol>
      <div className="mt-4 flex flex-col gap-3">
        <Button
          disabled={rows.length >= DIARY_LIMITS.meals}
          onClick={() =>
            setRows((all) => [
              ...all,
              { id: null, key: null, name: '', rowKey: `new-${String(++fresh)}` },
            ])
          }
        >
          <Plus size={18} strokeWidth={2.4} aria-hidden />
          {t('nutrition.addMeal')}
        </Button>
        {generic ? <ErrorNote>{errorText(t, generic)}</ErrorNote> : null}
      </div>
    </Sheet>
  );
}
