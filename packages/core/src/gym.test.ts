import { describe, expect, it } from 'vitest';
import { fitsGym, gymSwaps } from './gym';

const squat = { id: 'back-squat', equipment: ['barbell', 'rack'] };
const legPress = { id: 'leg-press', equipment: ['machine'] };
const goblet = { id: 'goblet-squat', equipment: ['kettlebell'] };
const pushups = { id: 'pushups', equipment: ['body-only'] };
const bench = { id: 'bench-press', equipment: ['barbell', 'bench'] };

describe('«Мой зал» at the start of a programme (task 035)', () => {
  it('fits when all the equipment is there; the body always is; no gym set — everything', () => {
    expect(fitsGym(squat.equipment, ['barbell', 'rack', 'bench'])).toBe(true);
    expect(fitsGym(squat.equipment, ['barbell'])).toBe(false);
    expect(fitsGym(pushups.equipment, [])).toBe(true);
    expect(fitsGym(squat.equipment, null)).toBe(true);
    expect(fitsGym([], ['dumbbells'])).toBe(true);
  });

  it('a gym without a barbell: the first alternative it has, or none', () => {
    const gym = ['dumbbells', 'kettlebell', 'pull-up-bar'];
    const swaps = gymSwaps(
      [
        { slotId: 's1', exercise: squat, alternatives: [legPress, goblet] },
        { slotId: 's2', exercise: bench, alternatives: [legPress] },
        { slotId: 's3', exercise: pushups, alternatives: [] },
        { slotId: 's1', exercise: squat, alternatives: [legPress, goblet] },
      ],
      gym,
    );
    expect(swaps).toEqual([
      { slotId: 's1', exercise: squat, replacement: goblet },
      { slotId: 's2', exercise: bench, replacement: null },
    ]);
    expect(gymSwaps([{ slotId: 's1', exercise: squat, alternatives: [goblet] }], null)).toEqual([]);
  });
});
