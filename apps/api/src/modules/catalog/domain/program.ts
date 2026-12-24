import type {
  Locale,
  ProgramGoal,
  ProgramLevel,
  ProgramProgression,
  ProgressionRule,
} from '@athletic/core';
import type { Id } from '../../../shared/kernel/index.js';

/** author = the owner's own programmes, base = proven programmes by sport, custom = built by a user. */
export type ProgramTier = 'author' | 'base' | 'custom';
export type SlotRole = 'main' | 'accessory';

export interface SetModifiers {
  /** Pause in seconds and where (e.g. 'bottom'). */
  pause?: { seconds: number; at?: string };
  /** Tempo like '3-1-1-0'. */
  tempo?: string;
}

export interface ProgramTranslation {
  locale: Locale;
  name: string;
  description: string | null;
  /** «Подходит, если…» on the catalogue card (task 033). */
  fitsIf: string | null;
}

/** One exercise slot of a session template. */
export interface SessionSlot {
  id: Id;
  position: number;
  role: SlotRole;
  /** Default exercise. */
  exerciseId: Id;
  /** "Exercise of choice" slot: the user may swap to any of these. */
  alternativeIds: Id[];
  /** Same groupId = superset / circuit. */
  groupId: string | null;
  /** Progression rule per programme variant, e.g. { strength: RepWave, volume: BlockStep }. */
  rules: Record<string, ProgressionRule>;
  modifiers: SetModifiers | null;
}

export interface ProgramSession {
  id: Id;
  key: string;
  position: number;
  translations: { locale: Locale; name: string }[];
  /** Ordered by position. */
  exercises: SessionSlot[];
  /** One of «мои тренировки» this session reads its name and slots from (task 037). */
  sourceSessionId: Id | null;
}

/** Programme template header (what the list shows). */
export interface ProgramHeader {
  id: Id;
  slug: string;
  tier: ProgramTier;
  /** streetlifting | bodybuilding | powerlifting | armwrestling | fitness | … */
  sport: string;
  /** Macro variants of the same template, e.g. ['strength', 'volume']. */
  variants: string[];
  weeksPerBlock: number;
  /** null: endless (one's own programme, task 037). */
  blocks: number | null;
  /** How the 1RM changes, per variant (core progression methods). */
  progression: ProgramProgression;
  /** null for author and base programmes. */
  ownerId: Id | null;
  translations: ProgramTranslation[];
  /** The catalogue card and the pick (task 033, core ProgramMeta). */
  goal: ProgramGoal | null;
  level: ProgramLevel | null;
  daysPerWeek: number[];
  sessionMinutes: number | null;
  equipment: string[];
  /** Unpublished: only the admin sees it in the catalogue. */
  published: boolean;
  /** template: one to run; library: «мои тренировки»; custom: «моя программа» (task 037). */
  kind: ProgramKind;
  /** When it last changed: the admin's form is checked against it (task 063). */
  updatedAt?: Date;
}

export type ProgramKind = 'template' | 'library' | 'custom';

export interface Program extends ProgramHeader {
  /** Ordered by position. */
  sessions: ProgramSession[];
}

/** A user's editable copy of a programme; translations are copied from the source rows. */
export interface ProgramCopy {
  slug: string;
  sport: string;
  variants: string[];
  weeksPerBlock: number;
  blocks: number | null;
  progression: ProgramProgression;
  ownerId: Id;
  sourceProgramId: Id;
  sessions: {
    sourceSessionId: Id;
    position: number;
    key: string;
    exercises: Omit<SessionSlot, 'id'>[];
  }[];
}

/** Copies get a unique slug of their own: `<source>-copy-<base36 time>`. */
export const copySlug = (sourceSlug: string, now: number = Date.now()): string =>
  `${sourceSlug}-copy-${now.toString(36)}`;
