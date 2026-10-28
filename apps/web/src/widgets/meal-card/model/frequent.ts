import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  getListFrequentFoodsQueryKey,
  pinFood,
  unpinFood,
  useListFrequentFoods,
} from '@/shared/api';
import { errorText } from '@/shared/lib';
import { toast } from '@/shared/ui';

/**
 * «Частое» of a meal and its pins (task 054, SPEC app-v2 N1): the list, whether a food is pinned,
 * and «Закрепить» / «Открепить» — the chip's long press and the entry's sheet use the same.
 */
export function useFrequent(mealId: string, enabled = true) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const list = useListFrequentFoods({ mealId }, { query: { enabled } });
  const pinOf = (foodId: string) =>
    list.data?.find((f) => f.food.id === foodId && f.pinId)?.pinId ?? null;

  const toggle = async (foodId: string, name: string) => {
    const pinId = pinOf(foodId);
    try {
      if (pinId) await unpinFood(pinId);
      else await pinFood({ mealId, foodId });
    } catch (e) {
      toast(errorText(t, e), 'error');
      return;
    }
    await qc.invalidateQueries({ queryKey: getListFrequentFoodsQueryKey({ mealId }) });
    toast(pinId ? t('nutrition.unpinned', { name }) : t('nutrition.pinned', { name }));
  };

  return { list, pinOf, toggle };
}
