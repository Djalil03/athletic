import type { Locale, ProgramProgression, ProgressionRule } from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';

/** What training needs from the catalogue. The catalog module implements it. */

export interface ExerciseInfo {
  id: Id;
  slug: string;
  name: string;
  technique: string | null;
  equipment: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
  movements: string[];
  bodyweightLoaded: boolean;
  repTolerance: number;
  /** compound / isolation (task 048): the rest target and the warm-up go by it. */
  mechanic: 'compound' | 'isolation' | null;
}

export interface SetModifiers {
  pause?: { seconds: number; at?: string };
  tempo?: string;
}

export interface TemplateSlot {
  id: Id;
  role: 'main' | 'accessory';
  exerciseId: Id;
  alternativeIds: Id[];
  groupId: string | null;
  rules: Record<string, ProgressionRule>;
  modifiers: SetModifiers | null;
}

export interface TemplateSession {
  id: Id;
  key: string;
  name: string;
  /** Ordered by position. */
  exercises: TemplateSlot[];
}

export interface ProgramTemplate {
  id: Id;
  slug: string;
  name: string;
  ownerId: Id | null;
  variants: string[];
  weeksPerBlock: number;
  /** null: endless — one's own programme (task 037). */
  blocks: number | null;
  /** How the 1RM changes, per variant. */
  progression: ProgramProgression;
  /** Ordered by position; one week = one pass through them. */
  sessions: TemplateSession[];
}

export interface CatalogReader {
  exercisesByIds(ids: readonly Id[], locale: Locale): Promise<Map<Id, ExerciseInfo>>;
  /** Regardless of visibility; null when it doesn't exist. */
  programTemplate(id: Id, locale: Locale): Promise<ProgramTemplate | null>;
}

export const CATALOG_READER = Symbol('CatalogReader');
