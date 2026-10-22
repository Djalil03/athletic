import type { DoubleRule, LinearRule } from '@athletic/core';
import type { SeedProgram, SeedSessionExercise } from './streetlifting.js';

/**
 * Catalogue v1 (task 034, SPEC programs 6): proven schemes for the gym-goer, seeded unpublished —
 * the owner reads them through and publishes them in the admin area.
 *
 * A programme's week is one pass through its sessions, not a calendar week: "A / B every other
 * day" is two sessions, and three days a week give the classic A-B-A, B-A-B. Every slot keeps its
 * own working weight (task 032), so a lift is never repeated as two slots of one session list
 * where it should be one.
 */

const dbl = (sets: number, repsMin: number, repsMax: number): { mass: DoubleRule } => ({
  mass: { type: 'double', sets, repsMin, repsMax },
});
const lin = (sets: number, reps: number): { strength: LinearRule } => ({
  strength: { type: 'linear', sets, reps },
});

type Slot = SeedSessionExercise;
const main = (exercise: string, alternatives: string[], rules: Slot['rules']): Slot => ({
  exercise,
  alternatives,
  rules,
});
const acc = (
  exercise: string,
  alternatives: string[],
  rules: Slot['rules'],
  groupId?: string,
): Slot => ({ exercise, role: 'accessory', alternatives, rules, ...(groupId && { groupId }) });

// Alternatives by kind of gym: barbell → dumbbells / machine / cable / body weight.
const SQUAT = ['leg-press', 'goblet-squat', 'dumbbell-squat'];
const LEG_PRESS = ['hack-squat', 'goblet-squat', 'bulgarian-split-squat'];
const BENCH = ['dumbbell-bench-press', 'machine-bench-press', 'pushups'];
const DB_BENCH = ['bench-press', 'machine-bench-press', 'pushups'];
const INCLINE = [
  'barbell-incline-bench-press-medium-grip',
  'leverage-incline-chest-press',
  'incline-push-up',
];
const ROW = ['one-arm-dumbbell-row', 'seated-cable-rows', 'leverage-iso-row'];
const CABLE_ROW = ['bent-over-barbell-row', 'one-arm-dumbbell-row', 'leverage-iso-row'];
const PULLDOWN = ['pullups', 'band-assisted-pull-up', 'leverage-high-row'];
const PRESS = [
  'seated-dumbbell-press',
  'machine-shoulder-military-press',
  'shoulder-press-with-bands',
];
const DB_PRESS = [
  'standing-military-press',
  'machine-shoulder-military-press',
  'shoulder-press-with-bands',
];
const RDL = [
  'stiff-legged-dumbbell-deadlift',
  'smith-machine-stiff-legged-deadlift',
  'band-good-morning',
];
const LEG_CURL = ['seated-leg-curl', 'ball-leg-curl', 'seated-band-hamstring-curl'];
const LATERAL = [
  'standing-low-pulley-deltoid-raise',
  'lateral-raise-with-bands',
  'upright-barbell-row',
];
const CURL = ['dumbbell-bicep-curl', 'standing-biceps-cable-curl', 'machine-bicep-curl'];
const DB_CURL = ['barbell-curl', 'standing-biceps-cable-curl', 'machine-bicep-curl'];
const PUSHDOWN = [
  'standing-dumbbell-triceps-extension',
  'machine-triceps-extension',
  'band-skull-crusher',
];
const OVERHEAD = ['triceps-pushdown', 'ez-bar-skullcrusher', 'band-skull-crusher'];
const FLY = ['cable-crossover', 'butterfly', 'cross-over-with-bands'];
const REAR = ['reverse-flyes', 'reverse-machine-flyes', 'band-pull-apart'];
const HIP_THRUST = ['barbell-glute-bridge', 'hip-lift-with-band', 'pull-through'];
const LEG_EXT = ['bulgarian-split-squat', 'dumbbell-step-ups', 'single-leg-leg-extension'];
const CALF = [
  'standing-dumbbell-calf-raise',
  'standing-barbell-calf-raise',
  'calf-press-on-the-leg-press-machine',
];
const CORE = ['crunches', 'cable-crunch', 'hanging-leg-raise'];

const session = (key: string, ru: string, kk: string, en: string, exercises: Slot[]) => ({
  key,
  ru,
  kk,
  en,
  exercises,
});

export const FULLBODY_3: SeedProgram = {
  slug: 'fullbody-3',
  tier: 'base',
  sport: 'fitness',
  variants: ['mass'],
  weeksPerBlock: 4,
  blocks: 6,
  progression: { mass: { type: 'double' } },
  meta: {
    goal: 'mass',
    level: 'novice',
    daysPerWeek: [3],
    sessionMinutes: 60,
    equipment: ['barbell', 'dumbbells', 'bench', 'rack', 'cable'],
    published: false,
  },
  ru: {
    name: 'Фулбади 3 дня',
    description:
      'Всё тело за тренировку, две тренировки A и B через день: на неделе A-B-A, на следующей B-A-B. Базовые упражнения 3×8–12: когда все подходы на верхней границе, вес растёт на шаг.',
    fitsIf: 'вы занимаетесь меньше года и можете тренироваться три раза в неделю',
  },
  kk: {
    name: 'Фулбади 3 күн', // вычитка
    description:
      'Әр жаттығуда бүкіл дене, A және B жаттығулары күн ара: бір аптада A-B-A, келесісінде B-A-B. Негізгі жаттығулар 3×8–12: барлық тәсіл жоғарғы шекте болса, салмақ бір қадам өседі.', // вычитка
    fitsIf: 'бір жылдан аз шұғылданасыз және аптасына үш рет жаттыға аласыз', // вычитка
  },
  en: {
    name: 'Full body, 3 days',
    description:
      'The whole body every session, sessions A and B every other day: A-B-A one week, B-A-B the next. Main lifts 3×8–12: once every set is at the top, the weight goes up a step.',
    fitsIf: 'you have trained for less than a year and can train three times a week',
  },
  sessions: [
    session('A', 'Тренировка A', 'A жаттығуы', 'Session A', [
      main('back-squat', SQUAT, dbl(3, 8, 12)),
      main('bench-press', BENCH, dbl(4, 8, 12)),
      main('bent-over-barbell-row', ROW, dbl(4, 8, 12)),
      acc('side-lateral-raise', LATERAL, dbl(3, 10, 15)),
      acc('barbell-curl', CURL, dbl(3, 10, 15)),
      acc('triceps-pushdown', PUSHDOWN, dbl(3, 10, 15)),
    ]),
    session('B', 'Тренировка B', 'B жаттығуы', 'Session B', [
      main('romanian-deadlift', RDL, dbl(3, 8, 12)),
      main('leg-press', LEG_PRESS, dbl(4, 10, 15)),
      main('incline-dumbbell-press', INCLINE, dbl(3, 8, 12)),
      main('wide-grip-lat-pulldown', PULLDOWN, dbl(4, 8, 12)),
      main('seated-dumbbell-press', DB_PRESS, dbl(2, 8, 12)),
      acc('leg-curl', LEG_CURL, dbl(3, 10, 15)),
    ]),
  ],
};

export const UPPER_LOWER: SeedProgram = {
  slug: 'upper-lower',
  tier: 'base',
  sport: 'fitness',
  variants: ['mass'],
  weeksPerBlock: 4,
  blocks: 6,
  progression: { mass: { type: 'double' } },
  meta: {
    goal: 'mass',
    level: 'intermediate',
    daysPerWeek: [4],
    sessionMinutes: 70,
    equipment: ['barbell', 'dumbbells', 'bench', 'rack', 'cable', 'machine'],
    published: false,
  },
  ru: {
    name: 'Верх / низ',
    description:
      'Четыре тренировки: верх A, низ A, верх B, низ B — каждая мышца дважды в неделю. Базовые 4×6–10, подсобка 3×10–15, вес растёт по двойной прогрессии.',
    fitsIf: 'вы занимаетесь год-три и готовы к четырём тренировкам в неделю',
  },
  kk: {
    name: 'Жоғары / төмен', // вычитка
    description:
      'Төрт жаттығу: жоғары A, төмен A, жоғары B, төмен B — әр бұлшықет аптасына екі рет. Негізгілері 4×6–10, қосалқылары 3×10–15, салмақ қос прогрессиямен өседі.', // вычитка
    fitsIf: 'бір-үш жыл шұғылданасыз және аптасына төрт жаттығуға дайынсыз', // вычитка
  },
  en: {
    name: 'Upper / lower',
    description:
      'Four sessions: upper A, lower A, upper B, lower B — every muscle twice a week. Main lifts 4×6–10, accessories 3×10–15, the weight grows by double progression.',
    fitsIf: 'you have trained for one to three years and can train four times a week',
  },
  sessions: [
    session('upper-a', 'Верх A', 'Жоғары A', 'Upper A', [
      main('bench-press', BENCH, dbl(4, 6, 10)),
      main('bent-over-barbell-row', ROW, dbl(4, 6, 10)),
      main('seated-dumbbell-press', DB_PRESS, dbl(3, 8, 12)),
      acc('wide-grip-lat-pulldown', PULLDOWN, dbl(3, 10, 15)),
      acc('barbell-curl', CURL, dbl(3, 10, 15)),
      acc('triceps-pushdown', PUSHDOWN, dbl(3, 10, 15)),
    ]),
    session('lower-a', 'Низ A', 'Төмен A', 'Lower A', [
      main('back-squat', SQUAT, dbl(4, 6, 10)),
      main('romanian-deadlift', RDL, dbl(4, 6, 10)),
      acc('leg-extension', LEG_EXT, dbl(3, 10, 15)),
      acc('leg-curl', LEG_CURL, dbl(3, 10, 15)),
      acc('standing-calf-raise', CALF, dbl(3, 10, 15)),
    ]),
    session('upper-b', 'Верх B', 'Жоғары B', 'Upper B', [
      main('incline-dumbbell-press', INCLINE, dbl(4, 6, 10)),
      main('seated-cable-rows', CABLE_ROW, dbl(4, 6, 10)),
      acc('side-lateral-raise', LATERAL, dbl(3, 10, 15)),
      acc('dumbbell-flyes', FLY, dbl(3, 10, 15)),
      acc('dumbbell-bicep-curl', DB_CURL, dbl(3, 10, 15)),
      acc('triceps-overhead-extension-with-rope', OVERHEAD, dbl(3, 10, 15)),
    ]),
    session('lower-b', 'Низ B', 'Төмен B', 'Lower B', [
      main('leg-press', LEG_PRESS, dbl(4, 8, 12)),
      main('barbell-hip-thrust', HIP_THRUST, dbl(4, 8, 12)),
      acc(
        'bulgarian-split-squat',
        ['walking-lunge', 'dumbbell-step-ups', 'smith-single-leg-split-squat'],
        dbl(3, 10, 15),
      ),
      acc(
        'seated-leg-curl',
        ['leg-curl', 'ball-leg-curl', 'seated-band-hamstring-curl'],
        dbl(3, 10, 15),
      ),
      acc('cable-crunch', CORE.filter((s) => s !== 'cable-crunch').concat('plank'), dbl(3, 10, 15)),
    ]),
  ],
};

const PPL_META = {
  goal: 'mass',
  level: 'intermediate',
  sessionMinutes: 70,
  equipment: ['barbell', 'dumbbells', 'bench', 'rack', 'cable', 'machine'],
  published: false,
} as const;

export const PPL_3: SeedProgram = {
  slug: 'ppl-3',
  tier: 'base',
  sport: 'fitness',
  variants: ['mass'],
  weeksPerBlock: 4,
  blocks: 6,
  progression: { mass: { type: 'double' } },
  meta: { ...PPL_META, daysPerWeek: [3], equipment: [...PPL_META.equipment] },
  ru: {
    name: 'Тяни / толкай / ноги — 3 дня',
    description:
      'Классический сплит: жимы, тяги и ноги — по тренировке на каждое. Каждая мышца раз в неделю, зато большим объёмом: база 4×6–10, изоляция 3×10–15.',
    fitsIf: 'вы занимаетесь больше года и тренируетесь три раза в неделю',
  },
  kk: {
    name: 'Тарт / ит / аяқ — 3 күн', // вычитка
    description:
      'Классикалық сплит: итерулер, тартулар және аяқ — әрқайсысына бір жаттығу. Әр бұлшықет аптасына бір рет, бірақ үлкен көлеммен: негізгі 4×6–10, оқшау 3×10–15.', // вычитка
    fitsIf: 'бір жылдан көп шұғылданасыз және аптасына үш рет жаттығасыз', // вычитка
  },
  en: {
    name: 'Push / pull / legs — 3 days',
    description:
      'The classic split: presses, pulls and legs — a session for each. Every muscle once a week, with more sets: main lifts 4×6–10, isolation 3×10–15.',
    fitsIf: 'you have trained for over a year and train three times a week',
  },
  sessions: [
    session('push', 'Толкай', 'Ит', 'Push', [
      main('bench-press', BENCH, dbl(4, 6, 10)),
      main('seated-dumbbell-press', DB_PRESS, dbl(3, 6, 10)),
      acc('incline-dumbbell-press', INCLINE, dbl(3, 8, 12)),
      acc(
        'cable-crossover',
        ['dumbbell-flyes', 'butterfly', 'cross-over-with-bands'],
        dbl(3, 10, 15),
      ),
      acc('side-lateral-raise', LATERAL, dbl(3, 10, 15)),
      acc('triceps-pushdown', PUSHDOWN, dbl(3, 10, 15)),
      acc('triceps-overhead-extension-with-rope', OVERHEAD, dbl(3, 10, 15)),
    ]),
    session('pull', 'Тяни', 'Тарт', 'Pull', [
      main('bent-over-barbell-row', ROW, dbl(4, 6, 10)),
      main('wide-grip-lat-pulldown', PULLDOWN, dbl(4, 6, 10)),
      acc('seated-cable-rows', CABLE_ROW, dbl(3, 8, 12)),
      acc('face-pull', REAR, dbl(3, 10, 15)),
      acc('barbell-curl', CURL, dbl(4, 8, 12)),
      acc(
        'hammer-curl',
        ['cable-hammer-curls-rope-attachment', 'reverse-barbell-curl', 'reverse-cable-curl'],
        dbl(3, 10, 15),
      ),
    ]),
    session('legs', 'Ноги', 'Аяқ', 'Legs', [
      main('back-squat', SQUAT, dbl(4, 6, 10)),
      main('romanian-deadlift', RDL, dbl(4, 6, 10)),
      acc('leg-press', LEG_PRESS, dbl(3, 10, 15)),
      acc('leg-extension', LEG_EXT, dbl(3, 10, 15)),
      acc('leg-curl', LEG_CURL, dbl(4, 10, 15)),
      acc('barbell-hip-thrust', HIP_THRUST, dbl(3, 8, 12)),
      acc('standing-calf-raise', CALF, dbl(3, 10, 15)),
    ]),
  ],
};

export const PPL_6: SeedProgram = {
  slug: 'ppl-6',
  tier: 'base',
  sport: 'fitness',
  variants: ['mass'],
  weeksPerBlock: 4,
  blocks: 6,
  progression: { mass: { type: 'double' } },
  meta: { ...PPL_META, daysPerWeek: [6], sessionMinutes: 60, equipment: [...PPL_META.equipment] },
  ru: {
    name: 'Тяни / толкай / ноги — 6 дней',
    description:
      'Тот же сплит дважды в неделю: тренировки A и B с разными упражнениями. Каждая мышца два раза в неделю, подходов за тренировку меньше, чем в версии на 3 дня.',
    fitsIf: 'вы занимаетесь больше года и готовы тренироваться шесть дней в неделю',
  },
  kk: {
    name: 'Тарт / ит / аяқ — 6 күн', // вычитка
    description:
      'Сол сплит аптасына екі рет: әртүрлі жаттығулары бар A және B жаттығулары. Әр бұлшықет аптасына екі рет, бір жаттығудағы тәсілдер 3 күндік нұсқадан аз.', // вычитка
    fitsIf: 'бір жылдан көп шұғылданасыз және аптасына алты күн жаттығуға дайынсыз', // вычитка
  },
  en: {
    name: 'Push / pull / legs — 6 days',
    description:
      'The same split twice a week: sessions A and B with different lifts. Every muscle twice a week, with fewer sets per session than the 3-day version.',
    fitsIf: 'you have trained for over a year and can train six days a week',
  },
  sessions: [
    session('push-a', 'Толкай A', 'Ит A', 'Push A', [
      main('bench-press', BENCH, dbl(3, 6, 10)),
      main('seated-dumbbell-press', DB_PRESS, dbl(2, 8, 12)),
      acc(
        'cable-crossover',
        ['dumbbell-flyes', 'butterfly', 'cross-over-with-bands'],
        dbl(2, 10, 15),
      ),
      acc('side-lateral-raise', LATERAL, dbl(2, 10, 15)),
      acc('triceps-pushdown', PUSHDOWN, dbl(3, 10, 15)),
    ]),
    session('pull-a', 'Тяни A', 'Тарт A', 'Pull A', [
      main('bent-over-barbell-row', ROW, dbl(3, 6, 10)),
      main('wide-grip-lat-pulldown', PULLDOWN, dbl(3, 8, 12)),
      acc('barbell-curl', CURL, dbl(3, 8, 12)),
    ]),
    session('legs-a', 'Ноги A', 'Аяқ A', 'Legs A', [
      main('back-squat', SQUAT, dbl(3, 6, 10)),
      main('romanian-deadlift', RDL, dbl(3, 8, 12)),
      acc('leg-extension', LEG_EXT, dbl(2, 10, 15)),
      acc('leg-curl', LEG_CURL, dbl(3, 10, 15)),
      acc('standing-calf-raise', CALF, dbl(3, 10, 15)),
    ]),
    session('push-b', 'Толкай B', 'Ит B', 'Push B', [
      main('incline-dumbbell-press', INCLINE, dbl(3, 8, 12)),
      main('standing-military-press', PRESS, dbl(3, 6, 10)),
      acc('dumbbell-flyes', FLY, dbl(2, 10, 15)),
      acc('side-lateral-raise', LATERAL, dbl(2, 10, 15)),
      acc('triceps-overhead-extension-with-rope', OVERHEAD, dbl(3, 10, 15)),
    ]),
    session('pull-b', 'Тяни B', 'Тарт B', 'Pull B', [
      main('seated-cable-rows', CABLE_ROW, dbl(3, 8, 12)),
      main(
        'pullups',
        ['wide-grip-lat-pulldown', 'band-assisted-pull-up', 'leverage-high-row'],
        dbl(3, 6, 10),
      ),
      acc(
        'reverse-flyes',
        ['face-pull', 'reverse-machine-flyes', 'band-pull-apart'],
        dbl(2, 10, 15),
      ),
      acc(
        'hammer-curl',
        ['cable-hammer-curls-rope-attachment', 'reverse-barbell-curl', 'reverse-cable-curl'],
        dbl(3, 10, 15),
      ),
    ]),
    session('legs-b', 'Ноги B', 'Аяқ B', 'Legs B', [
      main('leg-press', LEG_PRESS, dbl(3, 8, 12)),
      main('barbell-hip-thrust', HIP_THRUST, dbl(3, 8, 12)),
      acc(
        'bulgarian-split-squat',
        ['walking-lunge', 'dumbbell-step-ups', 'smith-single-leg-split-squat'],
        dbl(3, 10, 15),
      ),
      acc(
        'seated-leg-curl',
        ['leg-curl', 'ball-leg-curl', 'seated-band-hamstring-curl'],
        dbl(3, 10, 15),
      ),
    ]),
  ],
};

export const STRENGTH_5X5: SeedProgram = {
  slug: 'strength-5x5',
  tier: 'base',
  sport: 'fitness',
  variants: ['strength'],
  weeksPerBlock: 4,
  blocks: 6,
  progression: { strength: { type: 'linear' } },
  meta: {
    goal: 'strength',
    level: 'novice',
    daysPerWeek: [3],
    sessionMinutes: 60,
    equipment: ['barbell', 'bench', 'rack'],
    published: false,
  },
  ru: {
    name: 'Сила 5×5',
    description:
      'Три базовых упражнения за тренировку, A и B через день: на неделе A-B-A, на следующей B-A-B. Сделал все 5×5 — в следующий раз на шаг тяжелее; три неудачи подряд — приложение предложит снизить вес на 10 %.',
    fitsIf: 'вы хотите стать сильнее в приседе, жиме и тяге и занимаетесь меньше года',
  },
  kk: {
    name: 'Күш 5×5', // вычитка
    description:
      'Әр жаттығуда үш негізгі қимыл, A және B күн ара: бір аптада A-B-A, келесісінде B-A-B. Барлық 5×5 орындалса — келесіде бір қадам ауыр; қатарынан үш сәтсіздік — қосымша салмақты 10 %-ға азайтуды ұсынады.', // вычитка
    fitsIf: 'отыруда, жатып итеруде және тартуда күшейгіңіз келеді және бір жылдан аз шұғылданасыз', // вычитка
  },
  en: {
    name: 'Strength 5×5',
    description:
      'Three main lifts a session, A and B every other day: A-B-A one week, B-A-B the next. All 5×5 done — a step heavier next time; three misses in a row — the app offers 10 % less.',
    fitsIf: 'you want a stronger squat, press and pull and have trained for less than a year',
  },
  sessions: [
    session('A', 'Тренировка A', 'A жаттығуы', 'Session A', [
      main('back-squat', ['leg-press', 'smith-machine-squat', 'goblet-squat'], lin(5, 5)),
      main('bench-press', BENCH, lin(5, 5)),
      main('bent-over-barbell-row', ROW, lin(5, 5)),
    ]),
    session('B', 'Тренировка B', 'B жаттығуы', 'Session B', [
      main('back-squat', ['leg-press', 'smith-machine-squat', 'goblet-squat'], lin(5, 5)),
      main('standing-military-press', PRESS, lin(5, 5)),
      main(
        'barbell-deadlift',
        ['romanian-deadlift', 'smith-machine-stiff-legged-deadlift', 'one-arm-kettlebell-swings'],
        lin(1, 5),
      ),
    ]),
  ],
};

export const FITNESS_3: SeedProgram = {
  slug: 'fitness-3',
  tier: 'base',
  sport: 'fitness',
  variants: ['fitness'],
  weeksPerBlock: 4,
  blocks: 6,
  progression: { fitness: { type: 'double' } },
  meta: {
    goal: 'fitness',
    level: 'novice',
    daysPerWeek: [3],
    sessionMinutes: 45,
    equipment: ['dumbbells', 'bench', 'cable', 'machine', 'kettlebell'],
    published: false,
  },
  ru: {
    name: 'Форма 3 дня',
    description:
      'Всё тело за 45 минут: базовое упражнение, затем подсобка суперсетами — два упражнения подряд без отдыха, отдых короткий. 12–15 повторений, вес растёт, когда добраны все.',
    fitsIf: 'вы хотите быть в форме и тренироваться три раза в неделю по 45 минут',
  },
  kk: {
    name: 'Пішін 3 күн', // вычитка
    description:
      'Бүкіл дене 45 минутта: негізгі жаттығу, содан кейін суперсеттер — екі жаттығу демалыссыз қатар, демалыс қысқа. 12–15 қайталау, бәрі толғанда салмақ өседі.', // вычитка
    fitsIf: 'пішінде болғыңыз келеді және аптасына үш рет 45 минуттан жаттыққыңыз келеді', // вычитка
  },
  en: {
    name: 'Fit, 3 days',
    description:
      'The whole body in 45 minutes: a main lift, then accessories in supersets — two exercises back to back, short rests. 12–15 reps, the weight goes up once all are there.',
    fitsIf: 'you want to keep fit with three 45-minute sessions a week',
  },
  sessions: [
    session('A', 'Тренировка A', 'A жаттығуы', 'Session A', [
      main('goblet-squat', ['dumbbell-squat', 'leg-press', 'bodyweight-squat'], {
        fitness: dbl(3, 12, 15).mass,
      }),
      acc('dumbbell-bench-press', DB_BENCH, { fitness: dbl(3, 12, 15).mass }, 'a'),
      acc(
        'one-arm-dumbbell-row',
        ['seated-cable-rows', 'bent-over-barbell-row', 'leverage-iso-row'],
        { fitness: dbl(3, 12, 15).mass },
        'a',
      ),
      acc(
        'dumbbell-rear-lunge',
        ['walking-lunge', 'bodyweight-walking-lunge', 'dumbbell-step-ups'],
        { fitness: dbl(2, 12, 15).mass },
        'b',
      ),
      acc(
        'plank',
        ['crunches', 'cable-crunch', 'ab-roller'],
        { fitness: dbl(2, 12, 15).mass },
        'b',
      ),
    ]),
    session('B', 'Тренировка B', 'B жаттығуы', 'Session B', [
      main(
        'stiff-legged-dumbbell-deadlift',
        ['romanian-deadlift', 'one-arm-kettlebell-swings', 'band-good-morning'],
        { fitness: dbl(3, 12, 15).mass },
      ),
      acc('seated-dumbbell-press', DB_PRESS, { fitness: dbl(3, 12, 15).mass }, 'a'),
      acc('wide-grip-lat-pulldown', PULLDOWN, { fitness: dbl(3, 12, 15).mass }, 'a'),
      acc('leg-curl', LEG_CURL, { fitness: dbl(2, 12, 15).mass }, 'b'),
      acc('side-lateral-raise', LATERAL, { fitness: dbl(2, 12, 15).mass }, 'b'),
      acc('crunches', ['cable-crunch', 'hanging-leg-raise', 'ab-crunch-machine'], {
        fitness: dbl(2, 12, 15).mass,
      }),
    ]),
  ],
};

/** In the catalogue's order (the pick keeps it on ties). */
export const CATALOG_V1: SeedProgram[] = [
  FULLBODY_3,
  UPPER_LOWER,
  PPL_3,
  PPL_6,
  STRENGTH_5X5,
  FITNESS_3,
];
