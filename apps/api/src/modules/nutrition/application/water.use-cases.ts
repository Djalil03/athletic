import { DEFAULT_WATER_SETTINGS, waterGoalMl } from '@athletic/core';
import { Inject, Injectable } from '@nestjs/common';
import type { Id } from '../../../shared/kernel/index.js';
import { Clock } from '../../training/index.js';
import { assertDiaryDate } from '../domain/diary.js';
import {
  BODY_WEIGHT_READER,
  WATER_GOAL_READER,
  WATER_REPOSITORY,
  type BodyWeightReader,
  type WaterGoalReader,
  type WaterRepository,
} from '../domain/ports.js';

export interface WaterView {
  date: string;
  glasses: number;
  glassMl: number;
  /** The day's goal: one's own, else by the body weight on that day (core waterGoalMl). */
  goalMl: number;
}

/** Water of a day and its goal (task 052, SPEC app-v2 N8): on «Сегодня» and in «Питание» alike. */
@Injectable()
export class Water {
  constructor(
    @Inject(WATER_REPOSITORY) private readonly water: WaterRepository,
    @Inject(WATER_GOAL_READER) private readonly goals: WaterGoalReader,
    @Inject(BODY_WEIGHT_READER) private readonly weights: BodyWeightReader,
    private readonly clock: Clock,
  ) {}

  async get(userId: Id, date: string): Promise<WaterView> {
    // The diary's window (042): any day back, up to tomorrow.
    assertDiaryDate(date, this.clock.utcToday(), false);
    return this.view(userId, date, (await this.water.glassesOn(userId, date)) ?? 0);
  }

  /** The day's glasses as given: the same value twice writes the same row. */
  async set(userId: Id, date: string, glasses: number): Promise<WaterView> {
    assertDiaryDate(date, this.clock.utcToday(), true);
    await this.water.save(userId, date, glasses);
    return this.view(userId, date, glasses);
  }

  private async view(userId: Id, date: string, glasses: number): Promise<WaterView> {
    const [own, weight] = await Promise.all([
      this.goals.ownGoalMl(userId),
      this.weights.latestOn(userId, date),
    ]);
    return {
      date,
      glasses,
      glassMl: DEFAULT_WATER_SETTINGS.glassMl,
      goalMl: waterGoalMl(own, weight?.weightKg ?? null),
    };
  }
}
