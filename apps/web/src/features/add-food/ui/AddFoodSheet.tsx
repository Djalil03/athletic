import { useQueryClient } from '@tanstack/react-query';
import { ChevronLeft } from 'lucide-react';
import { lazy, Suspense, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { invalidateDiary } from '@/entities/nutrition';
import { ApiError, getListFoodsQueryKey, useAddFoodEntry, type FoodDto } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { IconButton, SegmentedControl, Sheet, Spinner, toast } from '@/shared/ui';
import { FoodAmount, type EntryAmount } from './FoodAmount';
import { FoodCardSheet } from './FoodCardSheet';
import { FoodSearch } from './FoodSearch';
import { OwnFoodForm } from './OwnFoodForm';
import { SayFood } from './SayFood';

// The barcode reader is its own file, loaded when «Штрихкод» opens (task 066).
const BarcodeScan = lazy(() => import('./BarcodeScan').then((m) => ({ default: m.BarcodeScan })));

type Step =
  | { kind: 'search' }
  | { kind: 'amount'; food: FoodDto }
  | { kind: 'create'; name: string; note?: string }
  | { kind: 'edit'; food: FoodDto }
  | { kind: 'scan' };

/**
 * «Добавить» of a meal (task 044, SPEC nutrition 6; app-v2 N2): «Словами» first (056) — the meal
 * as one says it — or «Поиск»: find a food (or scan it, or make one's own), say how much, and it
 * is in the meal. One clientId per entry: a repeat writes nothing twice.
 */
export function AddFoodSheet({
  open,
  onOpenChange,
  date,
  mealId,
  mealTitle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The day shown, YYYY-MM-DD. */
  date: string;
  mealId: string;
  mealTitle: string;
}) {
  const { t } = useTranslation();
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('addFood.title', { meal: mealTitle })}
      closeLabel={t('nutrition.cancel')}
      size="full"
    >
      {/* Mounted only while open: each opening starts from the search and a new clientId. */}
      {open && (
        <AddFoodBody
          date={date}
          mealId={mealId}
          mealTitle={mealTitle}
          onDone={() => onOpenChange(false)}
        />
      )}
    </Sheet>
  );
}

function AddFoodBody({
  date,
  mealId,
  mealTitle,
  onDone,
}: {
  date: string;
  mealId: string;
  mealTitle: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const add = useAddFoodEntry();
  const [step, setStep] = useState<Step>({ kind: 'search' });
  const [tab, setTab] = useState<'say' | 'search'>('say');
  const [info, setInfo] = useState<FoodDto | null>(null);
  const [clientId] = useState(() => crypto.randomUUID());
  const [confirmGrams, setConfirmGrams] = useState<number | null>(null);

  const addEntry = async (foodId: string, amount: EntryAmount) => {
    const res = await add
      .mutateAsync({
        data: {
          clientId,
          date,
          mealId,
          foodId,
          ...amount,
          ...(confirmGrams !== null && { confirm: true }),
        },
      })
      .catch((e: unknown) => {
        if (e instanceof ApiError && e.message === 'amount_too_large') {
          const grams = (e.body as { details?: { grams?: number } } | null)?.details?.grams;
          setConfirmGrams(grams ?? null);
        }
        return null;
      });
    if (!res) return;
    await invalidateDiary(qc);
    toast(t('addFood.added', { meal: mealTitle }));
    onDone();
  };

  const toAmount = (food: FoodDto) => {
    setInfo(null);
    setConfirmGrams(null);
    add.reset();
    setStep({ kind: 'amount', food });
  };
  const back =
    step.kind === 'search' ? null : (
      <IconButton
        aria-label={t('addFood.back')}
        variant="secondary"
        onClick={() => setStep({ kind: 'search' })}
      >
        <ChevronLeft size={20} strokeWidth={2.4} aria-hidden />
      </IconButton>
    );
  const failure =
    add.error && !(add.error instanceof ApiError && add.error.message === 'amount_too_large')
      ? errorText(t, add.error)
      : null;

  return (
    <div className="flex flex-col gap-4">
      {back && (
        <div className="flex items-center gap-3">
          {back}
          <p className="heading m-0 min-w-0 flex-1 truncate">
            {step.kind === 'amount'
              ? step.food.name
              : step.kind === 'create'
                ? t('addFood.createTitle')
                : step.kind === 'edit'
                  ? t('addFood.editTitle')
                  : t('addFood.scanTitle')}
          </p>
        </div>
      )}
      {step.kind === 'search' && (
        <SegmentedControl
          label={t('say.tabs')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'say', label: t('say.tab') },
            { value: 'search', label: t('say.search') },
          ]}
        />
      )}
      {step.kind === 'search' && tab === 'say' && (
        <SayFood
          mealId={mealId}
          mealTitle={mealTitle}
          date={date}
          onCreate={(name) => setStep({ kind: 'create', name })}
          onDone={onDone}
        />
      )}
      {step.kind === 'search' && tab === 'search' && (
        <FoodSearch
          onPick={toAmount}
          onInfo={setInfo}
          onCreate={(name) => setStep({ kind: 'create', name })}
          onScan={() => setStep({ kind: 'scan' })}
        />
      )}
      {step.kind === 'amount' && (
        <FoodAmount
          key={step.food.id}
          food={step.food}
          mealTitle={mealTitle}
          pending={add.isPending}
          error={failure}
          confirmGrams={confirmGrams}
          onAdd={(amount) => void addEntry(step.food.id, amount)}
        />
      )}
      {step.kind === 'create' && (
        <OwnFoodForm
          initialName={step.name}
          note={step.note}
          mealTitle={mealTitle}
          pending={add.isPending}
          onCreated={(food, grams) => void addEntry(food.id, { grams })}
        />
      )}
      {step.kind === 'edit' && (
        <OwnFoodForm
          key={step.food.id}
          initialName=""
          mealTitle={mealTitle}
          pending={false}
          editing={step.food}
          onCreated={() => undefined}
          onSaved={(food) => {
            void qc.invalidateQueries({ queryKey: getListFoodsQueryKey() });
            toAmount(food);
          }}
        />
      )}
      {step.kind === 'scan' && (
        <Suspense fallback={<Spinner />}>
          <BarcodeScan
            onFound={toAmount}
            onMissing={({ offFound, name }) =>
              setStep({
                kind: 'create',
                name: name ?? '',
                note:
                  offFound && name ? t('addFood.offNoNutrients', { name }) : t('addFood.notFound'),
              })
            }
          />
        </Suspense>
      )}
      {failure && step.kind === 'create' ? <p className="body-sm m-0">{failure}</p> : null}
      <FoodCardSheet
        food={info}
        onClose={() => setInfo(null)}
        onChoose={toAmount}
        onFix={(food) => {
          setInfo(null);
          setStep({ kind: 'edit', food });
        }}
      />
    </div>
  );
}
