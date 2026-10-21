import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { CycleReviewExerciseDto } from '@/shared/api';
import { ReviewLiftCard } from './ReviewLiftCard';

/** Weighted pull-ups after a block; the heaviest week (2–3 reps) at +20 kg added weight. */
function lift(patch: Partial<CycleReviewExerciseDto>): CycleReviewExerciseDto {
  const options = patch.options ?? [0, 2.5, 5];
  return {
    exerciseId: 'pull-up',
    name: 'Подтягивания с отягощением',
    bodyweightLoaded: true,
    wave: true,
    facts: {
      sessionsPlanned: 3,
      sessionsLogged: 3,
      setsPlanned: 9,
      setsDone: 9,
      maxMissedReps: 0,
      loweredSessions: 0,
      readiness: { green: 3, orange: 0, red: 0 },
    },
    recommended: 5,
    reason: 'allDone',
    oneRepMax: 128.9,
    ...patch,
    options,
    previews: options.map((increment) => ({
      increment,
      week: 2,
      topWeekLoadBefore: 20,
      topWeekLoadAfter: 20 + increment,
    })),
  };
}

const meta = {
  title: 'features/ReviewLiftCard',
  component: ReviewLiftCard,
  args: { lift: lift({}), value: 5, onChange: () => undefined },
  decorators: [(Story) => <div className="max-w-xl">{Story()}</div>],
  render: function Render(args) {
    const [value, setValue] = useState(args.lift.recommended);
    return <ReviewLiftCard {...args} value={value} onChange={setValue} />;
  },
} satisfies Meta<typeof ReviewLiftCard>;
export default meta;
type Story = StoryObj<typeof meta>;

/** All to plan, green days: +5. */
export const AdvisePlus5: Story = {};

/** Two orange days: +2,5. */
export const AdvisePlus2_5: Story = {
  args: {
    lift: lift({
      recommended: 2.5,
      reason: 'tiredDays',
      facts: {
        sessionsPlanned: 3,
        sessionsLogged: 3,
        setsPlanned: 9,
        setsDone: 9,
        maxMissedReps: 0,
        loweredSessions: 0,
        readiness: { green: 1, orange: 2, red: 0 },
      },
    }),
  },
};

/** Clearly short and lowered once: keep. */
export const AdviseKeep: Story = {
  args: {
    lift: lift({
      recommended: 0,
      reason: 'miss',
      facts: {
        sessionsPlanned: 3,
        sessionsLogged: 3,
        setsPlanned: 9,
        setsDone: 6,
        maxMissedReps: 4,
        loweredSessions: 1,
        readiness: { green: 1, orange: 1, red: 1 },
      },
    }),
  },
};

/** Keep after last block's +5: "back to the last weight" is offered. */
export const WithBack: Story = {
  args: {
    lift: lift({
      recommended: 0,
      reason: 'lowered',
      options: [-5, 0, 2.5, 5],
      facts: {
        sessionsPlanned: 3,
        sessionsLogged: 3,
        setsPlanned: 9,
        setsDone: 8,
        maxMissedReps: 1,
        loweredSessions: 1,
        readiness: { green: 3, orange: 0, red: 0 },
      },
    }),
  },
};
