import type {
  Equipment,
  ExerciseCategory,
  ExerciseLevel,
  Force,
  Mechanic,
  Muscle,
} from '@athletic/core';

/**
 * The free-exercise-db set (github.com/yuhonas/free-exercise-db, Unlicense) and how its fields
 * map onto our vocabularies (task 024, SPEC exercise-catalog I1–I3). Pure functions: the import
 * script and its tests use them.
 */

/** Pinned: a re-run reads exactly the same data. */
export const SOURCE_COMMIT = 'f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5';
export const SOURCE_URL = `https://raw.githubusercontent.com/yuhonas/free-exercise-db/${SOURCE_COMMIT}`;

export interface SourceExercise {
  id: string;
  name: string;
  force: string | null;
  level: string;
  mechanic: string | null;
  equipment: string | null;
  primaryMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
  category: string;
  images: string[];
}

/** Ours ↔ the set (I1): these get the set's images, category and level; our fields stay. */
export const OURS: Record<string, string> = {
  'weighted-pull-up': 'Weighted_Pull_Ups',
  'weighted-dip': 'Dips_-_Triceps_Version',
  'bench-press': 'Barbell_Bench_Press_-_Medium_Grip',
  'back-squat': 'Barbell_Squat',
  'leg-press': 'Leg_Press',
  'bulgarian-split-squat': 'Split_Squat_with_Dumbbells',
  'walking-lunge': 'Dumbbell_Lunges',
  'leg-extension': 'Leg_Extensions',
  'leg-curl': 'Lying_Leg_Curls',
  'standing-calf-raise': 'Standing_Calf_Raises',
  'barbell-curl': 'Barbell_Curl',
  'hammer-curl': 'Hammer_Curls',
  'wrist-curl': 'Seated_Palm-Up_Barbell_Wrist_Curl',
  'reverse-wrist-curl': 'Seated_Palms-Down_Barbell_Wrist_Curl',
};

/**
 * Where the set contradicts its own instructions (found while translating): the instructions win.
 */
export const FIXES: Record<string, Partial<SourceExercise>> = {
  // Dumbbells in every step, a barbell in the equipment field.
  Incline_Bench_Pull: { equipment: 'dumbbell' },
  // The steps lift the leg out to the side: abduction.
  Band_Hip_Adductions: { primaryMuscles: ['abductors'] },
  // Both describe external rotation of the shoulder, not of the forearm.
  Dumbbell_Lying_Pronation: { primaryMuscles: ['shoulders'] },
  Dumbbell_Lying_Supination: { primaryMuscles: ['shoulders'] },
};
const fixed = (e: SourceExercise): SourceExercise => ({ ...e, ...FIXES[e.id] });

/**
 * Weighted body-weight lifts (I3): 1RM and load from body weight plus the belt. Pull-ups and
 * dips on bars; not bench dips, not assisted or kipping ones.
 */
export const BODYWEIGHT_LOADED = new Set([
  'Pullups',
  'Weighted_Pull_Ups',
  'Chin-Up',
  'One_Arm_Chin-Up',
  'Mixed_Grip_Chin',
  'Side_To_Side_Chins',
  'Gironda_Sternum_Chins',
  'V-Bar_Pullup',
  'Wide-Grip_Rear_Pull-Up',
  'Dips_-_Chest_Version',
  'Dips_-_Triceps_Version',
  'Parallel_Bar_Dip',
  'Ring_Dips',
]);

/**
 * The 100 most used exercises of a gym (I4): strength, beginner or intermediate, the usual
 * equipment — the owner reads their translations through first (task 029). Ours are not here:
 * they are read through already.
 */
export const TOP_100: readonly string[] = [
  'Barbell_Incline_Bench_Press_-_Medium_Grip',
  'Close-Grip_Barbell_Bench_Press',
  'Decline_Barbell_Bench_Press',
  'Wide-Grip_Barbell_Bench_Press',
  'Dumbbell_Bench_Press',
  'Incline_Dumbbell_Press',
  'Decline_Dumbbell_Bench_Press',
  'Dumbbell_Flyes',
  'Incline_Dumbbell_Flyes',
  'Cable_Crossover',
  'Low_Cable_Crossover',
  'Butterfly',
  'Machine_Bench_Press',
  'Smith_Machine_Bench_Press',
  'Smith_Machine_Incline_Bench_Press',
  'Pushups',
  'Push-Up_Wide',
  'Push-Ups_-_Close_Triceps_Position',
  'Dips_-_Chest_Version',
  'Bent-Arm_Dumbbell_Pullover',
  'Barbell_Deadlift',
  'Romanian_Deadlift',
  'Stiff-Legged_Barbell_Deadlift',
  'Sumo_Deadlift',
  'Bent_Over_Barbell_Row',
  'Reverse_Grip_Bent-Over_Rows',
  'One-Arm_Dumbbell_Row',
  'Bent_Over_Two-Dumbbell_Row',
  'T-Bar_Row_with_Handle',
  'Seated_Cable_Rows',
  'Seated_One-arm_Cable_Pulley_Rows',
  'Wide-Grip_Lat_Pulldown',
  'Close-Grip_Front_Lat_Pulldown',
  'V-Bar_Pulldown',
  'Underhand_Cable_Pulldowns',
  'Straight-Arm_Pulldown',
  'Pullups',
  'Chin-Up',
  'Inverted_Row',
  'Hyperextensions_Back_Extensions',
  'Barbell_Shrug',
  'Dumbbell_Shrug',
  'Standing_Military_Press',
  'Seated_Barbell_Military_Press',
  'Dumbbell_Shoulder_Press',
  'Seated_Dumbbell_Press',
  'Arnold_Dumbbell_Press',
  'Machine_Shoulder_Military_Press',
  'Smith_Machine_Overhead_Shoulder_Press',
  'Side_Lateral_Raise',
  'Seated_Side_Lateral_Raise',
  'Front_Dumbbell_Raise',
  'Front_Cable_Raise',
  'Reverse_Flyes',
  'Reverse_Machine_Flyes',
  'Seated_Bent-Over_Rear_Delt_Raise',
  'Face_Pull',
  'Upright_Barbell_Row',
  'EZ-Bar_Curl',
  'Dumbbell_Bicep_Curl',
  'Dumbbell_Alternate_Bicep_Curl',
  'Incline_Dumbbell_Curl',
  'Preacher_Curl',
  'Machine_Preacher_Curls',
  'Concentration_Curls',
  'Cable_Hammer_Curls_-_Rope_Attachment',
  'Standing_Biceps_Cable_Curl',
  'Reverse_Barbell_Curl',
  'Zottman_Curl',
  'Spider_Curl',
  'Triceps_Pushdown',
  'Triceps_Pushdown_-_Rope_Attachment',
  'Reverse_Grip_Triceps_Pushdown',
  'Lying_Triceps_Press',
  'EZ-Bar_Skullcrusher',
  'Standing_Dumbbell_Triceps_Extension',
  'Triceps_Overhead_Extension_with_Rope',
  'Tricep_Dumbbell_Kickback',
  'Bench_Dips',
  'Barbell_Full_Squat',
  'Front_Squat_Clean_Grip',
  'Goblet_Squat',
  'Hack_Squat',
  'Smith_Machine_Squat',
  'Barbell_Lunge',
  'Barbell_Walking_Lunge',
  'Dumbbell_Rear_Lunge',
  'Dumbbell_Step_Ups',
  'Seated_Leg_Curl',
  'Seated_Calf_Raise',
  'Standing_Barbell_Calf_Raise',
  'Thigh_Abductor',
  'Thigh_Adductor',
  'Barbell_Hip_Thrust',
  'Glute_Kickback',
  'Crunches',
  'Plank',
  'Cable_Crunch',
  'Russian_Twist',
  'Ab_Roller',
];

export const slugOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const categoryOf = (c: string): ExerciseCategory =>
  c === 'olympic weightlifting' ? 'olympic' : (c as ExerciseCategory);

const EQUIPMENT_MAP: Record<string, Equipment> = {
  'body only': 'body-only',
  barbell: 'barbell',
  dumbbell: 'dumbbells',
  kettlebells: 'kettlebell',
  machine: 'machine',
  cable: 'cable',
  bands: 'bands',
  'medicine ball': 'medicine-ball',
  'exercise ball': 'exercise-ball',
  'foam roll': 'foam-roll',
  'e-z curl bar': 'ez-bar',
  other: 'other',
};

const ON_THE_BAR = /pull[- ]?ups?\b|\bchin(?:-?ups?|s)?\b|muscle[- ]?up|hanging/i;
/** Named like a bar exercise, done elsewhere. */
const OFF_THE_BAR = /stretch|press to chin|good morning/i;
const ON_DIP_BARS = /^(dips|parallel bar dip)/i;

/**
 * The set names one piece of equipment (or none); what a pull-up or a dip also needs comes from
 * the name, so "Мой зал" without a bar hides them.
 */
export function equipmentOf(source: SourceExercise): Equipment[] {
  const e = fixed(source);
  const out = new Set<Equipment>();
  if (e.equipment) {
    const mapped = EQUIPMENT_MAP[e.equipment];
    if (!mapped) throw new Error(`unknown equipment "${e.equipment}" (${e.id})`);
    out.add(mapped);
  }
  const station = out.has('machine') || out.has('cable');
  if (!station && ON_THE_BAR.test(e.name) && !OFF_THE_BAR.test(e.name)) out.add('pull-up-bar');
  if (!station && ON_DIP_BARS.test(e.name)) out.add('dip-bars');
  return [...out];
}

/** Why a shoulder or forearm muscle went where it went: the list for the owner (I2). */
export interface MuscleDecision {
  id: string;
  name: string;
  role: 'primary' | 'secondary';
  from: 'shoulders' | 'forearms';
  to: Muscle;
  rule: string;
}

const DIRECT: Record<string, Muscle> = {
  chest: 'chest',
  triceps: 'triceps',
  biceps: 'biceps',
  lats: 'lats',
  traps: 'traps',
  glutes: 'glutes',
  hamstrings: 'hamstrings',
  adductors: 'adductors',
  abductors: 'abductors',
  calves: 'calves',
  quadriceps: 'quads',
  abdominals: 'core',
  'lower back': 'lower-back',
  'middle back': 'upper-back',
  neck: 'neck',
};

function shoulderOf(e: SourceExercise): [Muscle, string] {
  if (
    /rear|reverse fl|face pull|back fl|pull apart|external rotation|bent[- ]over.*(lateral|raise|fly)/i.test(
      e.name,
    )
  )
    return ['rear-delts', 'rear / reverse fly / face pull'];
  if (/lateral|upright|scaption|side raise|deltoid raise|iron cross/i.test(e.name))
    return ['side-delts', 'lateral raise / upright row'];
  if (e.force === 'pull') return ['rear-delts', 'a pull'];
  return ['front-delts', 'a press or a front raise'];
}

function forearmOf(e: SourceExercise): [Muscle, string] {
  if (/hammer|reverse.*curl|zottman|reverse grip/i.test(e.name))
    return ['brachioradialis', 'hammer / reverse curl'];
  if (/palms?-down|reverse wrist|wrist extension|supination/i.test(e.name))
    return ['forearm-extensors', 'palms down / supination'];
  return ['forearm-flexors', 'wrist curl, grip or holding the weight'];
}

/** Our muscles for the set's coarse ones; a muscle is never both primary and secondary. */
export function musclesOf(source: SourceExercise): {
  primary: Muscle[];
  secondary: Muscle[];
  decisions: MuscleDecision[];
} {
  const e = fixed(source);
  const decisions: MuscleDecision[] = [];
  const map = (list: string[], role: MuscleDecision['role']) =>
    list.map((m): Muscle => {
      if (m === 'shoulders' || m === 'forearms') {
        const [to, rule] = m === 'shoulders' ? shoulderOf(e) : forearmOf(e);
        decisions.push({ id: e.id, name: e.name, role, from: m, to, rule });
        return to;
      }
      const to = DIRECT[m];
      if (!to) throw new Error(`unknown muscle "${m}" (${e.id})`);
      return to;
    });
  const primary = [...new Set(map(e.primaryMuscles, 'primary'))];
  const secondary = [...new Set(map(e.secondaryMuscles, 'secondary'))].filter(
    (m) => !primary.includes(m),
  );
  return { primary, secondary, decisions };
}

/** The exercise's fields as our catalogue stores them (images are filled in by the import). */
export function fieldsOf(source: SourceExercise) {
  const e = fixed(source);
  const { primary, secondary } = musclesOf(e);
  return {
    equipment: equipmentOf(e),
    primaryMuscles: primary,
    secondaryMuscles: secondary,
    category: categoryOf(e.category),
    level: e.level as ExerciseLevel,
    mechanic: (e.mechanic as Mechanic | null) ?? null,
    force: (e.force as Force | null) ?? null,
    bodyweightLoaded: BODYWEIGHT_LOADED.has(e.id),
    reviewPriority: TOP_100.includes(e.id),
  };
}
