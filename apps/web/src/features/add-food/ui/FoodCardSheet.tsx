import { useTranslation } from 'react-i18next';
import { MACROS } from '@/entities/nutrition';
import type { FoodDto } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { formatKg, formatNumber } from '@/shared/lib';
import { Badge, Button, Sheet } from '@/shared/ui';

/**
 * The card of a food (task 044, SPEC nutrition 6): per 100 g, its measures, where it comes from;
 * Open Food Facts is credited as its licence asks. One's own «примерно» (058) says it is a guess
 * and offers to correct it.
 */
export function FoodCardSheet({
  food,
  onClose,
  onChoose,
  onFix,
}: {
  food: FoodDto | null;
  onClose: () => void;
  onChoose: (food: FoodDto) => void;
  /** Correct one's own food: the form with its values. */
  onFix?: (food: FoodDto) => void;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  return (
    <Sheet
      open={food !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title={food?.name ?? ''}
      description={food?.brand ?? undefined}
      closeLabel={t('nutrition.cancel')}
      footer={
        food ? (
          <Button variant="primary" size="lg" block onClick={() => onChoose(food)}>
            {t('addFood.card.choose')}
          </Button>
        ) : null
      }
    >
      {food && (
        <div className="flex flex-col gap-5">
          {food.source === 'estimate' && (
            <section className="flex flex-col items-start gap-2">
              <Badge>{t('addFood.estimate')}</Badge>
              <p className="body-sm m-0">{t('addFood.estimateHint')}</p>
              {onFix && <Button onClick={() => onFix(food)}>{t('addFood.fix')}</Button>}
            </section>
          )}
          <section className="flex flex-col gap-2">
            <h3 className="label m-0 text-ink-muted">{t('addFood.per100')}</h3>
            <dl className="m-0 grid grid-cols-4 gap-2">
              <div className="flex flex-col">
                <dt className="caption text-ink-muted">{t('nutrition.kcalTitle')}</dt>
                <dd className="numeral-md m-0 tabular-nums">{formatNumber(food.kcal, locale)}</dd>
              </div>
              {MACROS.map((m) => (
                <div key={m} className="flex flex-col">
                  <dt className="caption text-ink-muted">{t(`nutrition.${m}`)}</dt>
                  <dd className="numeral-md m-0 tabular-nums">
                    {formatKg(food[m], locale)}
                    <span className="body-sm text-ink-muted"> {t('nutrition.grams')}</span>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          {food.measures.length > 0 && (
            <section className="flex flex-col gap-1">
              <h3 className="label m-0 text-ink-muted">{t('addFood.card.measures')}</h3>
              <ul className="m-0 list-none p-0">
                {food.measures.map((m) => (
                  <li key={m.key} className="body">
                    {t('addFood.measureOption', {
                      unit: t(`nutrition.measure.${m.key}`, { count: 1 }),
                      grams: formatKg(m.grams, locale),
                    })}
                  </li>
                ))}
              </ul>
            </section>
          )}
          {/* «Моё блюдо» (056): what it is made of. */}
          {food.ingredients && food.ingredients.length > 0 && (
            <section className="flex flex-col gap-1">
              <h3 className="label m-0 text-ink-muted">{t('say.ingredients')}</h3>
              <ul className="m-0 list-none p-0">
                {food.ingredients.map((i) => (
                  <li key={i.foodId} className="body flex justify-between gap-3">
                    <span className="min-w-0">{i.name}</span>
                    <span className="shrink-0 tabular-nums text-ink-muted">
                      {t('nutrition.gramsOnly', { grams: formatKg(i.grams, locale) })}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="flex flex-col gap-1">
            <h3 className="label m-0 text-ink-muted">{t('addFood.card.source')}</h3>
            <p className="body m-0">{t(`addFood.card.${food.source}`)}</p>
            {food.attribution && (
              <p className="body-sm m-0 text-ink-muted">
                <a
                  href={food.attribution.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-ink underline underline-offset-2"
                >
                  {t('addFood.card.attribution')}
                </a>
                , {t('addFood.card.license')}
              </p>
            )}
          </section>
        </div>
      )}
    </Sheet>
  );
}
