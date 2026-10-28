import { useNavigate } from '@tanstack/react-router';
import {
  ChevronLeft,
  ChevronRight,
  Ellipsis,
  GlassWater,
  ListOrdered,
  SlidersHorizontal,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MACROS, mealTitle, NUTRIENT_COLOR, targetsText } from '@/entities/nutrition';
import { AddFoodSheet } from '@/features/add-food';
import { ProfileForm } from '@/features/nutrition-profile';
import {
  useGetMeals,
  useGetNutritionDay,
  useGetNutritionProfile,
  useGetNutritionTargets,
  useListBodyMetrics,
  type DayMealDto,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { cn, errorText, formatDay, formatNumber, localIsoDate, shiftIsoDate } from '@/shared/lib';
import { Button, Card, ErrorNote, IconButton, Menu, MenuItem, Spinner, toast } from '@/shared/ui';
import { DayTotals } from '@/widgets/day-totals';
import { MealCard } from '@/widgets/meal-card';
import { WaterCard, WaterGoalSheet } from '@/widgets/water-card';
import { IdeaCard } from './IdeaCard';
import { MealsSheet } from './MealsSheet';

/**
 * The last body weight, to start the questionnaire's weight field from; undefined while it
 * loads (the form takes it once, as its first value).
 */
function useLatestWeight(): number | null | undefined {
  const metrics = useListBodyMetrics().data;
  if (!metrics) return undefined;
  const latest = [...metrics].sort((a, b) => b.measuredOn.localeCompare(a.measuredOn))[0];
  return latest?.weightKg ?? null;
}

/** After the questionnaire: the targets, large, then the diary. */
function TargetsReveal({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const targets = useGetNutritionTargets();
  if (!targets.data)
    return targets.error ? <ErrorNote>{errorText(t, targets.error)}</ErrorNote> : <Spinner />;
  const locale = currentLocale();
  const n = targets.data;
  return (
    <div className="flex flex-col gap-6">
      <Card tone="raised" className="flex flex-col gap-4">
        <h1 className="label m-0 text-ink-muted">{t('nutrition.profile.yourTargets')}</h1>
        <p className="sr-only">{targetsText(n, t, locale)}</p>
        <p aria-hidden className="m-0 flex items-baseline gap-2">
          <span className="numeral-xl tabular-nums">{formatNumber(n.kcal, locale)}</span>
          <span className="title text-ink-muted">{t('nutrition.kcal')}</span>
        </p>
        <ul aria-hidden className="m-0 grid list-none grid-cols-3 gap-3 p-0">
          {MACROS.map((m) => (
            <li key={m} className="flex flex-col gap-1">
              <span className="body-sm flex items-center gap-1.5 text-ink-muted">
                <span className={cn('size-2 rounded-full', NUTRIENT_COLOR[m].bg)} />
                {t(`nutrition.${m}`)}
              </span>
              <span className="numeral-md tabular-nums">
                {formatNumber(n[m], locale)}{' '}
                <span className="body-sm text-ink-muted">{t('nutrition.grams')}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>
      <Button variant="primary" size="lg" block onClick={onDone}>
        {t('nutrition.profile.toDiary')}
      </Button>
    </div>
  );
}

/** «Питание» (task 043, SPEC nutrition 4–5): the questionnaire first, then the day. */
export function NutritionPage() {
  const { t } = useTranslation();
  const profile = useGetNutritionProfile();
  const weight = useLatestWeight();
  const [revealing, setRevealing] = useState(false);

  if (profile.error) return <ErrorNote>{errorText(t, profile.error)}</ErrorNote>;
  if (profile.data === undefined) return <Spinner />;
  if (revealing) return <TargetsReveal onDone={() => setRevealing(false)} />;
  if (profile.data === null && weight === undefined) return <Spinner />;
  if (profile.data === null)
    return (
      <ProfileForm
        profile={null}
        latestWeightKg={weight ?? null}
        onSaved={() => setRevealing(true)}
      />
    );
  return <DiaryDay />;
}

/** «Изменить параметры»: the questionnaire with what was entered. */
export function NutritionProfilePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const profile = useGetNutritionProfile();
  const weight = useLatestWeight();
  if (profile.error) return <ErrorNote>{errorText(t, profile.error)}</ErrorNote>;
  if (profile.data === undefined || weight === undefined) return <Spinner />;
  return (
    <ProfileForm
      edit
      profile={profile.data}
      latestWeightKg={weight}
      onSaved={() => {
        toast(t('nutrition.profile.saved'));
        void navigate({ to: '/nutrition' });
      }}
    />
  );
}

function DiaryDay() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const navigate = useNavigate();
  const today = localIsoDate();
  const [date, setDate] = useState(today);
  const day = useGetNutritionDay(date);
  const yesterday = useGetNutritionDay(shiftIsoDate(date, -1));
  const targets = useGetNutritionTargets({ date });
  const meals = useGetMeals();
  const [editingMeals, setEditingMeals] = useState(false);
  const [editingWater, setEditingWater] = useState(false);
  const [adding, setAdding] = useState<DayMealDto | null>(null);

  const shown = (meals.data ?? []).filter((m) => !m.hidden);
  const repeatable = new Set(
    (yesterday.data?.meals ?? []).filter((m) => m.entries.length > 0).map((m) => m.id),
  );
  const dateLabel =
    date === today
      ? t('nutrition.today')
      : formatDay(date, locale, date.slice(0, 4) !== today.slice(0, 4));

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between gap-2">
        <h1 className="display m-0">{t('nutrition.title')}</h1>
        <Menu
          trigger={
            <IconButton aria-label={t('nutrition.settings')} variant="secondary">
              <Ellipsis size={20} strokeWidth={2.4} aria-hidden />
            </IconButton>
          }
        >
          <MenuItem
            onSelect={() => setEditingMeals(true)}
            icon={<ListOrdered size={18} aria-hidden />}
          >
            {t('nutrition.mealsTitle')}
          </MenuItem>
          <MenuItem
            onSelect={() => void navigate({ to: '/nutrition/profile' })}
            icon={<SlidersHorizontal size={18} aria-hidden />}
          >
            {t('nutrition.editProfile')}
          </MenuItem>
          <MenuItem
            onSelect={() => setEditingWater(true)}
            icon={<GlassWater size={18} aria-hidden />}
          >
            {t('water.goalTitle')}
          </MenuItem>
        </Menu>
      </header>

      <nav aria-label={t('nutrition.dateNav')} className="flex items-center gap-2">
        <IconButton
          aria-label={t('nutrition.prevDay')}
          onClick={() => setDate(shiftIsoDate(date, -1))}
        >
          <ChevronLeft size={20} strokeWidth={2.4} aria-hidden />
        </IconButton>
        <p className="heading m-0 min-w-0 flex-1 text-center" aria-live="polite">
          {dateLabel}
        </p>
        <IconButton
          aria-label={t('nutrition.nextDay')}
          disabled={date >= shiftIsoDate(today, 1)}
          onClick={() => setDate(shiftIsoDate(date, 1))}
        >
          <ChevronRight size={20} strokeWidth={2.4} aria-hidden />
        </IconButton>
        {date !== today && (
          <Button variant="ghost" onClick={() => setDate(today)}>
            {t('nutrition.today')}
          </Button>
        )}
      </nav>

      {targets.data?.weightChangedSinceCustom && (
        <Card tone="flat" className="flex flex-col items-start gap-2">
          <p className="label m-0">{t('nutrition.weightChanged')}</p>
          <p className="body-sm m-0 text-ink-muted">{t('nutrition.weightChangedHint')}</p>
          <Button onClick={() => void navigate({ to: '/nutrition/profile' })}>
            {t('nutrition.updateTargets')}
          </Button>
        </Card>
      )}

      {day.error ? (
        <ErrorNote>{errorText(t, day.error)}</ErrorNote>
      ) : !day.data ? (
        <Spinner />
      ) : (
        <>
          <DayTotals
            total={day.data.total}
            targets={day.data.targets}
            against={day.data.against}
            note={
              day.data.targetsMissing === 'weight_required' ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="body-sm m-0 text-ink-muted">{t('nutrition.noWeight')}</p>
                  <Button onClick={() => void navigate({ to: '/nutrition/profile' })}>
                    {t('nutrition.editProfile')}
                  </Button>
                </div>
              ) : null
            }
          />
          {day.data.meals.map((m) => (
            <MealCard
              key={m.id}
              meal={m}
              date={date}
              meals={shown}
              repeatable={repeatable.has(m.id) && date > shiftIsoDate(today, -31)}
              onAdd={setAdding}
            />
          ))}
        </>
      )}

      {/* «Идея под остаток» after the meals, for today only (task 057). */}
      {date === today && <IdeaCard date={date} />}

      {/* Water at the bottom of the day (task 052): the same value as on «Сегодня». */}
      <WaterCard date={date} />
      <WaterGoalSheet open={editingWater} onOpenChange={setEditingWater} />

      <AddFoodSheet
        open={adding !== null}
        onOpenChange={(open) => {
          if (!open) setAdding(null);
        }}
        date={date}
        mealId={adding?.id ?? ''}
        mealTitle={adding ? mealTitle(adding, t) : ''}
      />

      {editingMeals && meals.data && (
        <MealsSheet
          meals={meals.data}
          open
          onOpenChange={(open) => {
            if (!open) setEditingMeals(false);
          }}
        />
      )}
    </div>
  );
}
