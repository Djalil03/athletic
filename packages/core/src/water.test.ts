import { describe, expect, it } from 'vitest';
import { glassesShown, waterGoalMl } from './index';

describe('water (SPEC app-v2 decision 2)', () => {
  it('by body weight: 33 ml a kg to the nearest 250', () => {
    expect(waterGoalMl(null, 80)).toBe(2750); // 2 640
    expect(waterGoalMl(null, 60)).toBe(2000); // 1 980
    expect(waterGoalMl(null, 100)).toBe(3250); // 3 300
  });

  it('one’s own goal wins; no weight — 2 500', () => {
    expect(waterGoalMl(3000, 80)).toBe(3000);
    expect(waterGoalMl(null, null)).toBe(2500);
  });

  it('12 glasses, or as many as a goal over 3 l takes, up to 20', () => {
    expect(glassesShown(2750)).toBe(12);
    expect(glassesShown(3000)).toBe(12);
    expect(glassesShown(3250)).toBe(13);
    expect(glassesShown(6000)).toBe(20);
  });
});
