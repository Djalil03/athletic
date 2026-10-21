import { useState } from 'react';
import type { CycleReviewDto } from '@/shared/api';

const recommended = (review: CycleReviewDto) =>
  Object.fromEntries(review.exercises.map((e) => [e.exerciseId, e.recommended]));

/** The athlete's choice per lift, starting at the recommendation. */
export function useReviewChoices(review: CycleReviewDto) {
  const [choices, setChoices] = useState<Record<string, number>>(() => recommended(review));
  return {
    choices,
    choose: (exerciseId: string, increment: number) =>
      setChoices((all) => ({ ...all, [exerciseId]: increment })),
    asAdvised: () => setChoices(recommended(review)),
  };
}
