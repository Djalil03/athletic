import { useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  kcalMismatch,
  kcalOfMacros,
  LOCALES,
  MEASURE_KEYS,
  type Locale,
  type MeasureKey,
} from '@athletic/core';
import {
  getAdminFood,
  useCreateAdminFood,
  useDeleteAdminFood,
  usePublishFood,
  useReplaceAdminFood,
  type AdminFoodDto,
  type AdminFoodInputDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import {
  emptyText,
  errorDetails,
  errorText,
  fieldErrorsOf,
  formatNumber,
  isChangedMeanwhile,
  parseDecimal,
  textOf,
  type FieldErrors,
  type LocalizedText,
} from '@/shared/lib';
import {
  Badge,
  Button,
  ChangedMeanwhileSheet,
  ChipSelect,
  ErrorNote,
  IconButton,
  SegmentedControl,
  Select,
  TextField,
  toast,
  Toggle,
  TranslatedField,
  UnsavedChangesGuard,
} from '@/shared/ui';

const NUTRIENTS = ['kcal', 'protein', 'fat', 'carbs'] as const;

interface FoodForm {
  type: 'product' | 'dish';
  values: Record<(typeof NUTRIENTS)[number], string>;
  measures: { key: MeasureKey; grams: string }[];
  name: LocalizedText;
  /** Comma-separated, per language. */
  aliases: LocalizedText;
  reviewed: Locale[];
  hidden: boolean;
}

const emptyForm = (): FoodForm => ({
  type: 'product',
  values: { kcal: '', protein: '', fat: '', carbs: '' },
  measures: [],
  name: emptyText(),
  aliases: emptyText(),
  reviewed: ['ru', 'en'],
  hidden: false,
});

function formOf(f: AdminFoodDto): FoodForm {
  const aliases = emptyText();
  for (const t of f.translations)
    if ((LOCALES as readonly string[]).includes(t.locale)) aliases[t.locale] = t.aliases.join(', ');
  return {
    type: f.type,
    values: {
      kcal: String(f.kcal),
      protein: String(f.protein),
      fat: String(f.fat),
      carbs: String(f.carbs),
    },
    measures: f.measures.map((m) => ({ key: m.key, grams: String(m.grams) })),
    name: textOf(f.translations, 'name'),
    aliases,
    reviewed: f.translations.filter((t) => t.status === 'reviewed').map((t) => t.locale),
    hidden: f.hidden,
  };
}

const inputOf = (form: FoodForm): AdminFoodInputDto => ({
  type: form.type,
  kcal: parseDecimal(form.values.kcal),
  protein: parseDecimal(form.values.protein),
  fat: parseDecimal(form.values.fat),
  carbs: parseDecimal(form.values.carbs),
  measures: form.measures.map((m) => ({ key: m.key, grams: parseDecimal(m.grams) })),
  translations: LOCALES.map((locale) => ({
    locale,
    name: form.name[locale],
    aliases: form.aliases[locale]
      .split(',')
      .map((a) => a.trim())
      .filter(Boolean),
    status: form.reviewed.includes(locale) ? 'reviewed' : 'machine',
  })),
  hidden: form.hidden,
});

/**
 * A food of the admin area (task 045): names and aliases in ru / kk / en, per 100 g with the
 * check «4·Б + 4·У + 9·Ж ≈ ккал» as it is typed, measures, read-through languages, hidden.
 * An athlete's own food can be moved to our base; one the diary points at is hidden, not deleted.
 */
export function FoodEditor({
  food,
  onSaved,
  onDeleted,
}: {
  food: AdminFoodDto | null;
  onSaved: (food: AdminFoodDto) => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const qc = useQueryClient();
  const [baseline, setBaseline] = useState(() => (food ? formOf(food) : emptyForm()));
  const [form, setForm] = useState(baseline);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  // The version the form was opened with; the server refuses a save over a newer one (task 063).
  const [version, setVersion] = useState(food?.updatedAt);
  const [conflict, setConflict] = useState(false);
  const create = useCreateAdminFood();
  const replace = useReplaceAdminFood();
  const remove = useDeleteAdminFood();
  const publish = usePublishFood();
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline);

  const set = <K extends keyof FoodForm>(key: K, value: FoodForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => (Object.keys(e).length ? {} : e));
  };
  const msg = (path: string) => (errors[path] ? t(`fieldErrors.${errors[path]}`) : undefined);
  const perLocale = (field: string) =>
    Object.fromEntries(LOCALES.map((l) => [l, msg(`${field}.${l}`)])) as Partial<
      Record<Locale, string>
    >;
  const refresh = () =>
    qc.invalidateQueries({
      predicate: (q) => String(q.queryKey[0]).startsWith('/api/admin/foods'),
    });

  const n = inputOf(form);
  const complete = [n.kcal, n.protein, n.fat, n.carbs].every(Number.isFinite);
  const mismatch = complete && kcalMismatch(n);

  const save = async (expected = version) => {
    try {
      const saved = food
        ? await replace.mutateAsync({
            id: food.id,
            data: { ...inputOf(form), expectedUpdatedAt: expected },
          })
        : await create.mutateAsync({ data: inputOf(form) });
      const next = formOf(saved);
      setBaseline(next);
      setForm(next);
      setVersion(saved.updatedAt);
      setConflict(false);
      await refresh();
      toast(t(food ? 'adminFoods.saved' : 'adminFoods.created'));
      onSaved(saved);
    } catch (e) {
      if (isChangedMeanwhile(e)) {
        setConflict(true);
        return;
      }
      setErrors(fieldErrorsOf(e) ?? {});
      if (!fieldErrorsOf(e)) toast(errorText(t, e), 'error');
    }
  };
  const openNew = async () => {
    if (!food) return;
    const fresh = await getAdminFood(food.id).catch(() => null);
    if (!fresh) return;
    const next = formOf(fresh);
    setBaseline(next);
    setForm(next);
    setVersion(fresh.updatedAt);
    setErrors({});
    setConflict(false);
    await refresh();
  };
  const overwrite = async () => {
    if (!food) return;
    const fresh = await getAdminFood(food.id).catch(() => null);
    if (fresh) await save(fresh.updatedAt);
  };
  const del = async () => {
    if (!food) return;
    try {
      await remove.mutateAsync({ id: food.id });
      await refresh();
      toast(t('adminFoods.deleted'));
      onDeleted();
    } catch (e) {
      const used = errorDetails<{ entries: number }>(e, 'food_in_use');
      toast(used ? t('adminFoods.inUse', { count: used.entries }) : errorText(t, e), 'error');
      setConfirmDelete(false);
    }
  };
  const toBase = async () => {
    if (!food) return;
    try {
      const saved = await publish.mutateAsync({ id: food.id });
      await refresh();
      toast(t('adminFoods.published'));
      onSaved(saved);
    } catch (e) {
      toast(errorText(t, e), 'error');
    }
  };

  const unused = MEASURE_KEYS.filter((k) => !form.measures.some((m) => m.key === k));
  const title = form.name.ru || t('adminFoods.newFood');
  return (
    <form
      className="flex flex-col gap-5 rounded-3xl bg-surface p-5"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      noValidate
    >
      <UnsavedChangesGuard when={dirty} />
      <ChangedMeanwhileSheet
        open={conflict}
        onOpenChange={setConflict}
        onOpenNew={() => void openNew()}
        onOverwrite={() => void overwrite()}
        busy={replace.isPending}
      />
      <header className="flex flex-col gap-2">
        <h2 className="title m-0">{title}</h2>
        {food && (
          <div className="flex flex-wrap gap-1.5">
            <Badge>{t(`adminFoods.sources.${food.source}`)}</Badge>
            {food.brand && <Badge>{food.brand}</Badge>}
            {food.barcode && <Badge>{food.barcode}</Badge>}
          </div>
        )}
      </header>

      <SegmentedControl
        label={t('adminFoods.type')}
        value={form.type}
        onChange={(type) => set('type', type)}
        options={(['product', 'dish'] as const).map((v) => ({
          value: v,
          label: t(`adminFoods.types.${v}`),
        }))}
      />

      <TranslatedField
        label={t('adminFoods.name')}
        value={form.name}
        onChange={(v) => set('name', v)}
        errors={perLocale('name')}
        maxLength={120}
      />
      <TranslatedField
        label={t('adminFoods.aliases')}
        value={form.aliases}
        onChange={(v) => set('aliases', v)}
        errors={perLocale('aliases')}
      />

      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="label mb-3 text-ink-muted">{t('adminFoods.per100')}</legend>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {NUTRIENTS.map((k) => (
            <TextField
              key={k}
              label={t(k === 'kcal' ? 'nutrition.kcalTitle' : `nutrition.${k}`)}
              suffix={k === 'kcal' ? t('nutrition.kcal') : t('nutrition.grams')}
              numeric
              value={form.values[k]}
              onChange={(e) => set('values', { ...form.values, [k]: e.target.value })}
              error={msg(k)}
            />
          ))}
        </div>
        {complete && (
          <p className="body-sm m-0" role="status">
            {t('adminFoods.check', { calc: formatNumber(kcalOfMacros(n), locale) })} —{' '}
            {t(mismatch ? 'adminFoods.checkOff' : 'adminFoods.checkOk')}
          </p>
        )}
      </fieldset>

      <fieldset className="m-0 flex flex-col gap-3 border-0 p-0">
        <legend className="label mb-3 text-ink-muted">{t('adminFoods.measures')}</legend>
        {form.measures.map((m, i) => {
          const name = t(`nutrition.measure.${m.key}`, { count: 1 });
          return (
            <div key={m.key} className="flex items-end gap-2">
              <Select
                label={t('nutrition.byMeasure')}
                hideLabel
                className="min-w-0 flex-1"
                value={m.key}
                onChange={(key) =>
                  set(
                    'measures',
                    form.measures.map((x, j) => (j === i ? { ...x, key } : x)),
                  )
                }
                options={[m.key, ...unused].map((k) => ({
                  value: k,
                  label: t(`nutrition.measure.${k}`, { count: 1 }),
                }))}
              />
              <TextField
                className="w-36"
                label={t('adminFoods.measureGrams')}
                aria-label={`${name}: ${t('adminFoods.measureGrams')}`}
                suffix={t('nutrition.grams')}
                numeric
                value={m.grams}
                onChange={(e) =>
                  set(
                    'measures',
                    form.measures.map((x, j) => (j === i ? { ...x, grams: e.target.value } : x)),
                  )
                }
                error={msg(`measures.${String(i)}.grams`)}
              />
              <IconButton
                className="mb-1.5"
                aria-label={t('adminFoods.removeMeasure', { measure: name })}
                onClick={() =>
                  set(
                    'measures',
                    form.measures.filter((_, j) => j !== i),
                  )
                }
              >
                <X size={18} strokeWidth={2.2} aria-hidden />
              </IconButton>
            </div>
          );
        })}
        {unused.length > 0 && (
          <Button
            className="self-start"
            onClick={() => set('measures', [...form.measures, { key: unused[0], grams: '' }])}
          >
            <Plus size={18} strokeWidth={2.4} aria-hidden />
            {t('adminFoods.addMeasure')}
          </Button>
        )}
      </fieldset>

      <ChipSelect
        label={t('adminFoods.reviewed')}
        groups={[
          {
            options: LOCALES.map((l) => ({ value: l, label: t(`language.${l}`) })),
          },
        ]}
        value={form.reviewed}
        onChange={(v) => set('reviewed', v)}
      />
      <p className="body-sm -mt-3 m-0 text-ink-muted">{t('adminFoods.reviewedHint')}</p>
      <Toggle
        label={t('adminFoods.hidden')}
        hint={t('adminFoods.hiddenHint')}
        checked={form.hidden}
        onChange={(v) => set('hidden', v)}
      />

      {(create.error ?? replace.error) && !fieldErrorsOf(create.error ?? replace.error) ? (
        <ErrorNote>{errorText(t, create.error ?? replace.error)}</ErrorNote>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          variant="primary"
          loading={create.isPending || replace.isPending}
          disabled={food !== null && !dirty}
        >
          {t('adminFoods.save')}
        </Button>
        {food?.source === 'user' && (
          <Button loading={publish.isPending} onClick={() => void toBase()}>
            {t('adminFoods.publish')}
          </Button>
        )}
        {food &&
          (confirmDelete ? (
            <Button variant="ghost" loading={remove.isPending} onClick={() => void del()}>
              {t('adminFoods.confirmDelete', { name: title })}
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setConfirmDelete(true)}>
              {t('adminFoods.delete')}
            </Button>
          ))}
      </div>
    </form>
  );
}
