import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ACTIVITY_LEVELS,
  NUTRITION_GOALS,
  NUTRITION_PROFILE_LIMITS,
  validateNutritionProfile,
  type ActivityLevel,
  type NutritionGoal,
} from '@athletic/core';
import { invalidateDiary } from '@/entities/nutrition';
import {
  getGetNutritionProfileQueryKey,
  getListBodyMetricsQueryKey,
  useAddBodyMetric,
  useSaveNutritionProfile,
  type NutritionProfileDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import {
  cn,
  errorText,
  fieldErrorsOf,
  formatKg,
  localIsoDate,
  parseDecimal,
  validationText,
  type FieldErrors,
} from '@/shared/lib';
import { Button, ErrorNote, SegmentedControl, TextField, Toggle } from '@/shared/ui';

type Sex = 'male' | 'female';
const MACRO_FIELDS = ['kcal', 'protein', 'fat', 'carbs'] as const;
type Custom = Record<(typeof MACRO_FIELDS)[number], string>;
/** A body weight the questionnaire takes, kg. */
const WEIGHT_KG = [20, 400] as const;
const LIMITS = NUTRITION_PROFILE_LIMITS;
/** Bounds per error path, as the core checks them. */
const RANGES: Record<string, readonly [number, number]> = {
  heightCm: LIMITS.heightCm,
  weight: WEIGHT_KG,
  birthDate: LIMITS.ageYears,
  'customTargets.kcal': LIMITS.kcal,
  'customTargets.protein': LIMITS.grams,
  'customTargets.fat': LIMITS.grams,
  'customTargets.carbs': LIMITS.grams,
};

/**
 * The nutrition questionnaire on one screen (task 043, SPEC nutrition 4): sex, date of birth,
 * height, weight (saved to the body weight when new), activity, goal, own targets if known.
 */
export function ProfileForm({
  profile,
  latestWeightKg,
  onSaved,
  edit = false,
}: {
  profile: NutritionProfileDto | null;
  /** The last body weight, to start the weight field from. */
  latestWeightKg: number | null;
  onSaved: () => void;
  edit?: boolean;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const qc = useQueryClient();
  const save = useSaveNutritionProfile();
  const addWeight = useAddBodyMetric();
  const [sex, setSex] = useState<Sex>(profile?.sex ?? 'male');
  const [birthDate, setBirthDate] = useState(profile?.birthDate ?? '');
  const [height, setHeight] = useState(profile ? formatKg(profile.heightCm, locale) : '');
  const [weight, setWeight] = useState(latestWeightKg ? formatKg(latestWeightKg, locale) : '');
  const [activity, setActivity] = useState<ActivityLevel>(profile?.activity ?? 'moderate');
  const [goal, setGoal] = useState<NutritionGoal>(profile?.goal ?? 'maintain');
  const c = profile?.customTargets;
  const [customOn, setCustomOn] = useState(Boolean(c));
  const [custom, setCustom] = useState<Custom>({
    kcal: c ? String(c.kcal) : '',
    protein: c ? String(c.protein) : '',
    fat: c ? String(c.fat) : '',
    carbs: c ? String(c.carbs) : '',
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const err = (path: string) => {
    const code = errors[path];
    if (!code) return undefined;
    const [min, max] = RANGES[path] ?? [];
    // «Рост — от 100 до 250 см»: the bounds are named, not just «вне диапазона» (task 062).
    if (code === 'out_of_range' && min !== undefined && max !== undefined)
      return validationText(t, { field: path, rule: 'min', min, max });
    return t(`fieldErrors.${code}`);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const customTargets = customOn
      ? {
          kcal: parseDecimal(custom.kcal),
          protein: parseDecimal(custom.protein),
          fat: parseDecimal(custom.fat),
          carbs: parseDecimal(custom.carbs),
        }
      : null;
    const input = {
      sex,
      birthDate,
      heightCm: parseDecimal(height),
      activity,
      goal,
      customTargets,
    };
    // Checked here as the API checks it (core), before anything is written.
    const found: FieldErrors = {};
    for (const error of validateNutritionProfile(
      {
        ...input,
        customTargets: customTargets && {
          kcal: customTargets.kcal,
          proteinG: customTargets.protein,
          fatG: customTargets.fat,
          carbsG: customTargets.carbs,
        },
      },
      localIsoDate(),
    )) {
      const [path = '', code = ''] = error.split(':');
      found[path.replace(/G$/, '')] = code;
    }
    const kg = parseDecimal(weight);
    const weightOk = kg >= WEIGHT_KG[0] && kg <= WEIGHT_KG[1];
    if (!weightOk && (weight.trim() || !latestWeightKg)) found.weight = 'out_of_range';
    setErrors(found);
    if (Object.keys(found).length) return;
    // A new weight goes to the body weight first: the targets are worked out from it.
    if (weightOk && kg !== latestWeightKg) {
      const ok = await addWeight
        .mutateAsync({ data: { weightKg: kg, measuredOn: localIsoDate() } })
        .then(() => true)
        .catch(() => false);
      if (!ok) return;
      await qc.invalidateQueries({ queryKey: getListBodyMetricsQueryKey() });
    }
    const res = await save.mutateAsync({ data: input }).catch((e: unknown) => {
      setErrors(fieldErrorsOf(e) ?? {});
      return null;
    });
    if (!res) return;
    setErrors({});
    await qc.invalidateQueries({ queryKey: getGetNutritionProfileQueryKey() });
    await qc.invalidateQueries({
      predicate: (q) => String(q.queryKey[0]).startsWith('/api/me/nutrition/targets'),
    });
    await invalidateDiary(qc);
    onSaved();
  };

  const failed = save.error && !fieldErrorsOf(save.error) ? save.error : addWeight.error;
  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-6" noValidate>
      <header className="flex flex-col gap-2">
        <h1 className="display m-0">
          {t(edit ? 'nutrition.profile.editTitle' : 'nutrition.profile.title')}
        </h1>
        <p className="body m-0 text-ink-muted">{t('nutrition.profile.intro')}</p>
      </header>

      <div className="flex flex-col gap-2">
        <span className="label text-ink-muted">{t('nutrition.profile.sex')}</span>
        <SegmentedControl
          label={t('nutrition.profile.sex')}
          value={sex}
          onChange={setSex}
          options={[
            { value: 'male', label: t('nutrition.profile.male') },
            { value: 'female', label: t('nutrition.profile.female') },
          ]}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <TextField
          className="col-span-2"
          label={t('nutrition.profile.birthDate')}
          type="date"
          value={birthDate}
          max={localIsoDate()}
          onChange={(e) => setBirthDate(e.target.value)}
          error={err('birthDate')}
          required
        />
        <TextField
          label={t('nutrition.profile.height')}
          numeric
          value={height}
          onChange={(e) => setHeight(e.target.value)}
          error={err('heightCm')}
          required
        />
        <TextField
          label={t('nutrition.profile.weight')}
          hint={t('nutrition.profile.weightHint')}
          numeric
          value={weight}
          onChange={(e) => setWeight(e.target.value)}
          error={err('weight')}
          required
        />
      </div>

      <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
        <legend className="label mb-2 text-ink-muted">{t('nutrition.profile.activity')}</legend>
        {ACTIVITY_LEVELS.map((a) => (
          <label
            key={a}
            className={cn(
              'flex cursor-pointer items-start gap-3 rounded-lg bg-surface p-4 shadow-[inset_0_0_0_1px_var(--line)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus',
              activity === a && 'shadow-[inset_0_0_0_2px_var(--ink)]',
            )}
          >
            <input
              type="radio"
              name="activity"
              value={a}
              checked={activity === a}
              onChange={() => setActivity(a)}
              className="mt-1 size-4 shrink-0 accent-(--ink)"
            />
            <span className="flex flex-col gap-0.5">
              <span className="label">{t(`nutrition.activity.${a}.label`)}</span>
              <span className="body-sm text-ink-muted">{t(`nutrition.activity.${a}.hint`)}</span>
            </span>
          </label>
        ))}
      </fieldset>

      <div className="flex flex-col gap-2">
        <span className="label text-ink-muted">{t('nutrition.profile.goal')}</span>
        <SegmentedControl
          label={t('nutrition.profile.goal')}
          value={goal}
          onChange={setGoal}
          options={NUTRITION_GOALS.map((g) => ({
            value: g,
            label: t(`nutrition.goal.${g}`),
            hint: t(`nutrition.profile.goalShort.${g}`),
          }))}
        />
        <p className="body-sm m-0 text-ink-muted">{t(`nutrition.goalHint.${goal}`)}</p>
      </div>

      <div className="flex flex-col gap-3">
        <Toggle
          label={t('nutrition.profile.custom')}
          hint={t('nutrition.profile.customHint')}
          checked={customOn}
          onChange={setCustomOn}
        />
        {customOn && (
          <div className="grid grid-cols-2 gap-3">
            {MACRO_FIELDS.map((k) => (
              <TextField
                key={k}
                label={t(k === 'kcal' ? 'nutrition.kcalTitle' : `nutrition.${k}`)}
                suffix={k === 'kcal' ? t('nutrition.kcal') : t('nutrition.grams')}
                inputMode="numeric"
                value={custom[k]}
                onChange={(e) => setCustom((all) => ({ ...all, [k]: e.target.value }))}
                error={err(`customTargets.${k}`)}
              />
            ))}
          </div>
        )}
      </div>

      <div className="sticky bottom-[calc(var(--nav-h)+var(--space-3))] z-20 -mx-2 flex flex-col gap-3 rounded-xl bg-glass p-2 shadow-lg [-webkit-backdrop-filter:var(--glass-blur)] [backdrop-filter:var(--glass-blur)] md:bottom-4">
        {failed ? <ErrorNote>{errorText(t, failed)}</ErrorNote> : null}
        <Button
          type="submit"
          variant="primary"
          size="lg"
          block
          loading={save.isPending || addWeight.isPending}
        >
          {t(edit ? 'nutrition.profile.submitEdit' : 'nutrition.profile.submit')}
        </Button>
      </div>
    </form>
  );
}
