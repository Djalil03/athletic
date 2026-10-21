import type { Messages } from './ru';

// Черновой перевод — нужна вычитка носителем языка.
export const kk: Messages = {
  language: { ru: 'Русский', kk: 'Қазақша', en: 'English' },
  auth: {
    // вычитка: 006
    heroTitle: 'Циклмен жаттық',
    heroText:
      'Бағдарлама сенің қай аптада екеніңді біледі және әр жаттығуға салмақты өзі есептейді.',
    heroWave: 'Цикл мысалы: үш блок, толқын 1ПМ-нің 80, 84, 89 және 60%',
    tagline: 'Циклдің қай аптасында екеніңді білетін бағдарлама.',
    signIn: 'Кіру',
    signUp: 'Тіркелу',
    email: 'Email',
    password: 'Құпиясөз',
    passwordHint: 'Кемінде 8 таңба',
    name: 'Аты',
    haveAccount: 'Аккаунтың бар ма?',
    noAccount: 'Аккаунтың жоқ па?',
  },
  errors: {
    invalid_credentials: 'Email немесе құпиясөз қате',
    email_taken: 'Бұл email тіркелген — кіріңіз',
    session_not_available: 'Бұл жаттығу жазылып немесе өткізіліп қойған. Бетті жаңартыңыз', // вычитка
    week_mismatch: 'Апта ауысып кетті. Бетті жаңартыңыз', // вычитка
    bodyweight_required: 'Дене салмағын көрсетіңіз — турник пен брусьяға керек',
    // вычитка: коды админки
    invalid_exercise: 'Белгіленген өрістерді тексеріңіз',
    invalid_program: 'Белгіленген өрістерді тексеріңіз',
    exercise_in_use: 'Жаттығу қолданылып жүр — жоюға болмайды',
    program_in_use: 'Бағдарламаны қолданушылар бар — жоюға болмайды',
    program_not_found: 'Бағдарлама табылмады',
    exercise_not_found: 'Жаттығу табылмады',
    client_id_reused: 'Бұл жаттығу басқа жіберіліммен жазылған. Бетті жаңартыңыз', // вычитка
    performed_on_out_of_range: 'Құрылғыдағы күн мен уақытты тексеріңіз — күн бүгіннен тым алыс', // вычитка
    invalid_cursor: 'Тарихты жүктеу мүмкін болмады. Бетті жаңартыңыз', // вычитка
    generic: 'Болмады. Байланысты тексеріп, қайталап көріңіз',
  },
  // вычитка: admin
  // вычитка: тема и профиль
  // вычитка: 006
  common: { loading: 'Жүктелуде' },
  cycle: {
    block: '{{n}}-блок',
    label: 'Цикл толқыны: {{weeks}} апта, биіктігі — 1ПМ үлесі, түсі — фаза',
  },
  theme: { label: 'Тақырып', system: 'Жүйедегідей', light: 'Ашық', dark: 'Қараңғы' },
  profile: { menu: 'Профиль', language: 'Тіл' },
  // вычитка: nav.sections
  nav: {
    today: 'Бүгін',
    programs: 'Бағдарламалар',
    admin: 'Басқару',
    progress: 'Прогресс',
    signOut: 'Шығу',
    sections: 'Бөлімдер',
  },
  // вычитка: весь блок
  // вычитка: adminUi, exerciseForm, programForm, fieldErrors, catalog — черновой перевод (002)
  adminUi: {
    title: 'Басқару панелі',
    exercises: 'Жаттығулар',
    programs: 'Бағдарламалар',
    backToApp: 'Жаттығуларға оралу',
    backToList: 'Тізімге оралу',
    search: 'Атауы немесе slug бойынша іздеу',
    allMuscles: 'Барлық бұлшықет',
    allMovements: 'Барлық қозғалыс',
    allEquipment: 'Барлық құрал',
    newExercise: 'Жаңа жаттығу',
    newProgram: 'Жаңа бағдарлама',
    pickExercise: 'Тізімнен жаттығуды таңдаңыз немесе жаңасын жасаңыз.',
    pickProgram: 'Тізімнен бағдарламаны таңдаңыз немесе жаңасын жасаңыз.',
    nothingFound: 'Ештеңе табылмады',
    noTranslation: 'Аударма жоқ',
    missing: 'Аударма жоқ: {{langs}}',
    errorInTab: '«{{lang}}» қойындысында қате бар',
    fixErrors: 'Белгіленген өрістердегі қателерді түзетіңіз',
    save: 'Сақтау',
    saving: 'Сақталуда…',
    saved: 'Сақталды',
    delete: 'Жою',
    confirmDelete: 'Біржола жою',
    deleted: 'Жойылды',
    cancel: 'Бас тарту',
    unsavedTitle: 'Өзгерістер сақталмаған',
    unsavedHint: 'Қазір шықсаңыз, түзетулер жоғалады.',
    stay: 'Қалу',
    leave: 'Сақтамай шығу',
    activeUsers: '{{n}} адамда белсенді',
    activeWarning:
      'Бағдарлама {{n}} адамда белсенді — өзгерістер олардың келесі жаттығуынан бастап қолданылады.',
  },
  exerciseForm: {
    slug: 'Slug',
    slugHint: 'Латын әріптері, сандар және дефис. Жасалғаннан кейін өзгермейді',
    name: 'Атауы',
    technique: 'Техникасы',
    primaryMuscles: 'Негізгі бұлшықеттер',
    secondaryMuscles: 'Қосымша бұлшықеттер',
    movements: 'Қозғалыстар',
    equipment: 'Құрал-жабдық',
    bodyweightLoaded: 'Дене салмағы + қосымша салмақ',
    bodyweightLoadedHint:
      'Турник, брусья: 1ПМ дене салмағымен бірге, жоспарда тек қосымша салмақ көрсетіледі',
    repTolerance: 'Қайталау коэффициенті',
    repToleranceHint: '1ПМ 100 кг болса, 5×10 → {{kg}} кг',
    inUsePrograms: 'Жоюға болмайды — жаттығу бағдарламаларда бар: {{list}}',
    inUseSets: 'Жоюға болмайды — онымен жазылған тәсілдер: {{n}}',
  },
  programForm: {
    header: 'Бағдарлама',
    slug: 'Slug',
    slugHint: 'Латын әріптері, сандар және дефис — бастау бетінің мекенжайы',
    tier: 'Деңгей',
    sport: 'Спорт түрі',
    variants: 'Нұсқалар',
    variantsHint: 'Мысалы strength және volume — әр жаттығудың әр нұсқаға өз ережесі бар',
    addVariant: 'Нұсқа қосу',
    progression: 'Прогрессия', // вычитка
    progressionWaveReview: 'Толқын қорытындысы — спортшы қосымшаны өзі шешеді', // вычитка
    progressionNone: 'Қосымшасыз', // вычитка
    increments: 'Қосымшалар, кг', // вычитка
    incrementNew: 'Жаңа қосымша, кг', // вычитка
    addIncrement: 'Қосу', // вычитка
    removeIncrement: '{{kg}} кг алып тастау', // вычитка
    incrementError: '{{kg}} кг: {{error}}', // вычитка
    reviewMark: 'Қорытынды', // вычитка
    reviewHint: 'Спортшы қосымшаны шешеді: {{list}} кг', // вычитка
    removeVariant: '{{v}} нұсқасын алып тастау',
    newVariant: 'Жаңа нұсқа',
    weeksPerBlock: 'Блоктағы апта саны',
    blocks: 'Блок саны',
    name: 'Атауы',
    description: 'Сипаттамасы',
    sessions: 'Аптаның жаттығулары',
    session: '{{n}}-жаттығу',
    addSession: 'Жаттығу қосу',
    removeSession: 'Жаттығуды жою',
    dragSession: 'Ретін өзгерту үшін сүйреңіз',
    moveSessionUp: 'Жаттығуды жоғары',
    moveSessionDown: 'Жаттығуды төмен',
    dndPicked: '{{key}} жаттығуы алынды',
    dndOver: '{{key}} жаттығуы {{over}} жаттығуының үстінде',
    dndDropped: '{{key}} жаттығуы қойылды',
    dndCancelled: 'Жылжыту тоқтатылды',
    sessionKey: 'Кілт',
    sessionName: 'Атауы',
    addExercise: 'Жаттығу қосу',
    removeExercise: 'Жаттығуды алып тастау',
    moveUp: 'Жоғары',
    moveDown: 'Төмен',
    exercise: 'Жаттығу',
    chooseExercise: 'Таңдаңыз…',
    role: 'Рөлі',
    roleMain: 'Негізгі',
    roleAccessory: 'Қосымша',
    alternatives: 'Таңдау бойынша',
    alternativesHint: 'Сол күні немен ауыстыруға болады',
    group: 'Суперсет',
    groupHint: 'Бірдей белгі — бір суперсет',
    pause: 'Үзіліс, с',
    pauseAt: 'Қай жерде',
    tempo: 'Қарқын',
    tempoHint: 'Мысалы 3-1-1-0',
    rule: 'Прогрессия ережесі',
    ruleFor: 'Нұсқа',
    ruleType: 'Түрі',
    type: {
      repWave: 'Қайталау толқыны',
      blockStep: 'Блок бойынша қадам',
      straight: 'Әр апта бірдей',
      percentWeeks: 'Апта бойынша пайыз',
    },
    sets: 'Тәсілдер',
    reps: 'Қайталау',
    repsFrom: 'бастап',
    repsTo: 'дейін',
    intensity: 'Қарқындылық',
    intensityHint: 'Кестеге көбейткіш, 1 — формула бойынша',
    week: '{{n}}-апта',
    deload: 'Жеңіл апта',
    percent: '1ПМ-нің %',
    addWeek: 'Апта қосу',
    removeWeek: '{{n}}-аптаны алып тастау',
    repsByBlock: 'Блок бойынша қайталау',
    block: '{{n}}-блок',
    addBlock: 'Блок қосу',
    removeBlock: '{{n}}-блокты алып тастау',
    percents: 'Апта бойынша пайыз',
    preview: 'Циклды алдын ала қарау',
    previewOneRepMax: 'Сынақ 1ПМ, кг',
    previewOneRepMaxAdded: 'Сынақ 1ПМ (қосымша салмақ), кг',
    previewBodyweight: 'Дене салмағы, кг',
    previewHint:
      'Сервердегі функциялармен осы жерде есептеледі. Турник пен брусья үшін қосымша салмаққа дене салмағы қосылады.',
    previewPick: 'Салмақтарды көру үшін жаттығуды таңдаңыз',
    previewInvalid: 'Ережені түзетіңіз — сонда мұнда салмақтар шығады',
    previewWhen: 'Блок / апта',
    previewSets: 'Тәсіл × қайталау',
    previewLoad: 'Салмақ',
  },
  fieldErrors: {
    required: 'Міндетті өріс',
    invalid_slug: 'Тек латын a–z, сандар және дефис',
    taken: 'Бос емес',
    duplicate: 'Қайталанады',
    duplicate_locale: 'Тіл екі рет көрсетілген',
    empty: 'Кемінде біреуі керек',
    unknown_value: 'Анықтамалықта жоқ мән',
    out_of_range: 'Рұқсат етілген ауқымнан тыс',
    invalid_key: 'Латын әріптері, сандар және дефис, 20 таңбаға дейін',
    unknown_exercise: 'Жаттығуды таңдаңыз',
    unknown_session: 'Жаттығу табылмады — бетті жаңартыңыз',
    unknown_slot: 'Жаттығу табылмады — бетті жаңартыңыз',
    unknown_variant: 'Бағдарламада мұндай нұсқа жоқ',
    invalid_tempo: 'Пішімі 3-1-1-0',
    not_an_object: 'Ереже берілмеген',
    unknown_type: 'Ереженің белгісіз түрі',
    sets_out_of_range: 'Тәсілдер — 1-ден 20-ға дейін',
    reps_out_of_range: 'Қайталау — 1-ден 20-ға дейін',
    min_greater_than_max: '«Бастап» мәні «дейін» мәнінен үлкен',
    percent_out_of_range: 'Пайыз — 30-дан 100-ге дейін',
    intensity_out_of_range: 'Қарқындылық — 0,5-тен 1,2-ге дейін',
    not_a_multiple: '1,25 кг-ға еселі', // вычитка
    not_positive: 'Нөлден үлкен', // вычитка
    not_ascending: 'Өсу ретімен', // вычитка
    missing_method: 'Прогрессияны таңдаңыз', // вычитка
  },
  catalog: {
    muscle: {
      chest: 'Кеуде',
      'front-delts': 'Алдыңғы дельта',
      'side-delts': 'Ортаңғы дельта',
      'rear-delts': 'Артқы дельта',
      triceps: 'Трицепс',
      biceps: 'Бицепс',
      brachioradialis: 'Иық-кәрі жілік бұлшықеті',
      'forearm-flexors': 'Білек бүгілткіштері',
      'forearm-extensors': 'Білек жазғыштары',
      fingers: 'Саусақтар',
      lats: 'Арқаның жалпақ бұлшықеті',
      'upper-back': 'Арқаның жоғарғы бөлігі',
      traps: 'Трапеция',
      'lower-back': 'Бел',
      core: 'Кор',
      glutes: 'Бөксе',
      quads: 'Квадрицепс',
      hamstrings: 'Сан бицепсі',
      adductors: 'Әкелуші бұлшықеттер',
      calves: 'Балтыр',
    },
    movementGroup: { base: 'Негізгі', arm: 'Армрестлинг' },
    movement: {
      'vertical-pull': 'Тік тарту',
      'vertical-push': 'Тік итеру',
      'horizontal-pull': 'Көлденең тарту',
      'horizontal-push': 'Көлденең итеру',
      squat: 'Отырып-тұру',
      hinge: 'Еңкею (тарту)',
      'single-leg': 'Бір аяқпен',
      'knee-extension': 'Тізені жазу',
      'knee-flexion': 'Тізені бүгу',
      'calf-raise': 'Аяқ ұшына көтерілу',
      carry: 'Көтеріп жүру',
      trunk: 'Тұлға',
      angle: 'Бұрыш (бицепс)',
      pronation: 'Пронация',
      supination: 'Супинация',
      'side-pressure': 'Бүйірлік қысым',
      'radial-deviation': 'Білезікті көтеру',
      'ulnar-deviation': 'Білезікті әкелу',
      'wrist-flexion': 'Білезікті бүгу',
      'wrist-extension': 'Білезікті жазу',
      fingers: 'Саусақтар',
    },
    equipment: {
      barbell: 'Штанга',
      dumbbells: 'Гантельдер',
      kettlebell: 'Гір тас',
      machine: 'Тренажер',
      cable: 'Блок',
      handle: 'Тұтқа',
      'loading-pin': 'Жүк қадасы',
      bench: 'Орындық',
      rack: 'Тіреулер',
      'pull-up-bar': 'Турник',
      'dip-bars': 'Брусья',
      'dip-belt': 'Шынжырлы белдік',
      gripper: 'Эспандер',
      bands: 'Резеңке',
    },
  },
  phase: {
    accumulation: 'Жинақтау',
    intensification: 'Қарқындату',
    realization: 'Жүзеге асыру',
    deload: 'Жеңіл апта',
  },
  notebook: {
    lastTime: 'өткен жолы {{load}} × {{reps}}', // вычитка
    plan: 'жоспар бойынша', // вычитка
    short: '{{n}} жетпеді', // вычитка
    over: 'жоспардан тыс +{{n}}', // вычитка
    addSet: '+ тәсіл', // вычитка
    removeSet: 'Соңғы тәсілді алып тастау', // вычитка
    addExercise: '+ жаттығу', // вычитка
    replace: 'Ауыстыру', // вычитка
    remove: 'Алып тастау', // вычитка
    removed: 'Алынды', // вычитка
    restore: 'Қайтару', // вычитка
    up: 'Жоғары', // вычитка
    down: 'Төмен', // вычитка
    exerciseMenu: 'Әрекеттер: {{name}}', // вычитка
    drag: 'Сүйреу: {{name}}', // вычитка
    dndPicked: 'Алынды: {{name}}', // вычитка
    dndOver: '{{name}} — {{over}} үстінде', // вычитка
    dndDropped: 'Қойылды: {{name}}', // вычитка
    dndCancelled: 'Ауыстыру тоқтатылды', // вычитка
    rest: 'демалыс {{time}}', // вычитка
    menu: 'Жаттығу', // вычитка
    note: 'Жазба', // вычитка
    noteLabel: 'Жаттығуға жазба', // вычитка
    noteDone: 'Дайын', // вычитка
    reset: 'Жаттығуды тастау', // вычитка
    resume: 'Жаттығуды жалғастырасыз ба?', // вычитка
    resumeHint: 'Белгілер осы құрылғыда сақталды', // вычитка
    continue: 'Жалғастыру', // вычитка
    restart: 'Басынан бастау', // вычитка
    free: 'Еркін жаттығу', // вычитка
    freeHint: 'Жаттығуларды жол-жөнекей қосыңыз — олар тарихқа және «өткен жолы» бөліміне түседі.', // вычитка
    restTimer: 'Демалыс секундомері', // вычитка
    pickTitle: 'Жаттығу', // вычитка
    search: 'Атауы бойынша іздеу', // вычитка
    alternatives: 'Баламалар', // вычитка
    catalog: 'Каталог', // вычитка
    nothing: 'Ештеңе табылмады', // вычитка
    logged: 'Жаттығу жазылды', // вычитка
  },
  week: {
    position: '{{block}}-блок · {{week}}-апта, барлығы {{total}}', // вычитка
    menu: 'Апта', // вычитка
    strip: 'Аптаның жаттығулары', // вычитка
    done: 'жасалды', // вычитка
    skipped: 'өткізілді', // вычитка
    todo: 'жасалмады', // вычитка
    next: 'келесі', // вычитка
    openDone: '{{name}}: жасалды, лентада ашу', // вычитка
    start: 'Бастау: {{name}}', // вычитка
    free: 'Еркін', // вычитка
    advance: 'Келесі апта', // вычитка
    confirm: 'Жасалмады: {{list}}. Өткізілді деп белгілеп, {{w}}-аптаға өту керек пе?', // вычитка
    go: 'Өту', // вычитка
    cancel: 'Болдырмау', // вычитка
    close: 'Жабу', // вычитка
    moved: '{{w}}-апта', // вычитка
    stalled_one: 'Апта {{count}} күннен бері жүріп жатыр. Келесісіне өтесіз бе?', // вычитка
    stalled_few: 'Апта {{count}} күннен бері жүріп жатыр. Келесісіне өтесіз бе?', // вычитка
    stalled_many: 'Апта {{count}} күннен бері жүріп жатыр. Келесісіне өтесіз бе?', // вычитка
    stalled_other: 'Апта {{count}} күннен бері жүріп жатыр. Келесісіне өтесіз бе?', // вычитка
    later: 'Кейін', // вычитка
    plan: 'Жаттығу жоспары', // вычитка
    sets: '{{sets}} × {{reps}}',
  },
  today: {
    // вычитка: 006
    position: '{{block}}-блок, {{week}}-апта, барлығы {{total}}',
    programLine: '{{program}}, {{variant}}',
    setsDone: '{{total}} ішінен {{done}}',
    setReps: '{{n}}-тәсіл, қайталау',
    addedLoad: 'Қосымша салмақ',
    workingLoad: 'Жұмыс салмағы',
    noProgram: 'Бағдарлама әлі таңдалмаған',
    noProgramHint: 'Бағдарлама таңда — әр жаттығудың салмағын қосымша өзі есептейді.',
    pickProgram: 'Бағдарлама таңдау',
    block: '{{n}}-блок',
    week: '{{total}} аптаның {{n}}-сі',
    readinessQuestion: 'Қалай қалпына келдің?',
    readinessHint:
      'Әзірге бұл тек жазба — жоспар өзгермейді. Кейін осы белгілер бойынша циклдерді түзетеміз.',
    ready: { green: 'Жақсы', orange: 'Орташа', red: 'Нашар' },
    percentOf1rm: '1ПМ-нің {{p}}%',
    unweighted: 'салмақсыз',
    chooseWeight: 'Жұмыс салмағын таңда — бұл жаттығу 1ПМ-ді анықтайды',
    pause: '{{s}} с үзіліс',
    swap: 'Ауыстыру',
    set: '{{n}}-сет',
    kg: 'кг',
    reps: 'рет',
    lessReps: 'Азырақ',
    moreReps: 'Көбірек',
    lessLoad: 'Салмақты азайту', // вычитка
    moreLoad: 'Салмақты көбейту', // вычитка
    belowPlan: 'жоспардан төмен', // вычитка
    lowerHint: 'Ауыр ма? Қалған тәсілдерге {{kg}} кг-ға дейін төмендету', // вычитка
    lower: 'Төмендету', // вычитка
    notNow: 'Қажет емес', // вычитка
    finish: 'Жаттығуды жазу',
    saving: 'Сақталуда…',
    needReadiness: 'Алдымен қалпына келуіңді белгіле',
  },
  // вычитка: progress (003)
  // вычитка: review (011)
  review: {
    blockDone: '{{n}}-блок аяқталды',
    todayHint: 'Толқынның қалай өткенін қараңыз да, салмақ қосуды шешіңіз.',
    summarize: 'Қорытындылау',
    later: 'Кейінірек',
    advice: 'Кеңес: +{{kg}} кг',
    adviceKeep: 'Кеңес: салмақты қалдыру',
    preview: '{{w}}-апта: {{from}} → {{to}} кг',
    previewSame: '{{w}}-апта: {{kg}} кг, өзгеріссіз', // вычитка
    weekLabel: '{{w}}-апта:',
    start: '{{n}}-блокты бастау',
    asAdvised: 'Қосымша кеңес бергендей',
    back: 'Алдыңғы салмақты қайтару',
    optionKeep: 'Қалдыру',
    optionBack: 'Қайтару',
    choice: 'Жаттығу бойынша шешім',
    others: 'Басқа негізгі жаттығулар',
    setsDone: '{{planned}} тәсілдің {{done}}',
    missed: '{{n}} қайталау жетпеді',
    orangeDays_one: '{{count}} қызғылт сары күн',
    orangeDays_few: '{{count}} қызғылт сары күн',
    orangeDays_many: '{{count}} қызғылт сары күн',
    orangeDays_other: '{{count}} қызғылт сары күн',
    redDays_one: '{{count}} қызыл күн',
    redDays_few: '{{count}} қызыл күн',
    redDays_many: '{{count}} қызыл күн',
    redDays_other: '{{count}} қызыл күн',
    lowered_one: 'Салмақ {{count}} рет азайтылды',
    lowered_few: 'Салмақ {{count}} рет азайтылды',
    lowered_many: 'Салмақ {{count}} рет азайтылды',
    lowered_other: 'Салмақ {{count}} рет азайтылды',
    readinessDots: 'Бағдаршам: жақсы {{green}}, орташа {{orange}}, нашар {{red}}',
    reason: {
      allDone: 'Бәрі жоспар бойынша, қалпына келу жақсы',
      nearMiss: 'Сәл жетпеді',
      tiredDays: 'Бірнеше ауыр күн болды',
      incomplete: 'Барлық жаттығу жазылмаған',
      miss: 'Едәуір жетпеді — салмақты бекітеміз',
      lowered: 'Жаттығуда салмақ азайтылды — салмақты бекітеміз',
      noOneRepMax: '1ПМ жоқ — салмақты алғашқы жаттығу береді',
    },
    done: '{{n}}-блокқа жаңа салмақтар',
    gain: '+{{kg}} кг',
    gainHint: 'ең ауыр аптаға', // вычитка
    toToday: 'Жаттығуға',
    retry: 'Қайталау',
  },
  progress: {
    skip: '{{name}} · өткізілді', // вычитка
    reviewPoint: 'Блок қорытындысы: {{chosen}} (кеңес {{recommended}})', // вычитка
    keep: 'қалдыру', // вычитка
    title: 'Прогресс',
    exercise: 'Жаттығу',
    otherExercise: 'Басқа жаттығулар',
    oneRepMax: '1ПМ',
    oneRepMaxTotal: 'Дене салмағымен 1ПМ',
    added: 'Қосымша салмақ',
    since: '{{date}} бастап',
    chartLabel: '1ПМ графигі, {{name}}. Нүктелер: {{n}}, {{min}}–{{max}} кг',
    legendPhase: 'Фон — цикл фазасы',
    noMark: 'белгісіз',
    source: { initial: 'бастапқы мән', manual: 'қолмен енгізілген' },
    empty: 'Алғашқы жаттығуды жазыңыз — мұнда күш графигі пайда болады',
    toToday: 'Жаттығуға',
    bodyweight: 'Дене салмағы',
    perMonth: 'айына',
    today: 'Бүгін',
    save: 'Сақтау',
    saved: 'Салмақ сақталды',
    bodyweightEmpty: 'Салмақты енгізіңіз — мұнда график пайда болады',
    weightRange: 'Салмақ — 20-дан 300 кг-ға дейін',
    history: 'Тарих',
    historyEmpty: 'Әзірге жаттығу жоқ',
    more: 'Тағы көрсету',
    noValue: '1ПМ жоқ',
    outcome: {
      complete: 'бәрі орындалды',
      nearMiss: 'сәл жетпеді',
      miss: 'жетпеді',
      firstSession: 'алғашқы жаттығу',
    },
    readiness: { green: 'жақсы', orange: 'орташа', red: 'нашар' },
  },
  result: {
    // вычитка: 006
    close: 'Жабу',
    position: '{{block}}-блок, {{week}}-апта',
    record: 'Жаңа рекорд',
    oneRepMaxOf: '1ПМ, {{name}}',
    unchanged: 'өзгеріссіз',
    nextLabel: 'Келесі',
    bodyweightNote: 'Дене салмағы мен қосымша салмақ бірге.',
    explain: {
      complete: 'Барлық тәсіл орындалды — келесі аптада салмақ артады.',
      nearMiss: 'Сәл жетпеді — келесі жаттығуда салмақ сол күйі.',
      miss: '1ПМ орындалған тәсілдер бойынша қайта есептелді — келесі жаттығу жеңілірек.',
      firstSession: 'Осы тәсілдер бойынша 1ПМ есептелді — салмақтар енді соған сүйенеді.',
    },
    title: 'Жазылды',
    complete: 'Бәрі орындалды — салмақ өседі',
    nearMiss: 'Сәл жетпеді — салмақ сол күйі',
    miss: 'Жетпеді — келесі жаттығу жеңілірек',
    firstSession: 'Алғашқы рет — 1ПМ осы сеттер бойынша есептелді',
    oneRepMax: '1ПМ',
    next: 'Келесі: {{name}}',
    done: 'Дайын',
  },
  programs: {
    // вычитка: 006
    tiers: 'Бағдарлама деңгейі',
    startCta: 'Бағдарламаны бастау',
    cycleLabel: '«{{name}}» бағдарламасының цикл толқыны',
    variantShort: { strength: '3 тәсіл, апталық толқын', volume: '5+ тәсіл, 10 → 9 → 8' },
    title: 'Бағдарламалар',
    tier: { author: 'Авторлық', base: 'Негізгі', custom: 'Өзімдікі' },
    tierOne: { author: 'Авторлық', base: 'Негізгі', custom: 'Өзімдікі' }, // вычитка
    sessionsPerWeek: 'Аптасына жаттығу: {{n}}',
    blocks: 'Блок саны: {{n}}, әрқайсысы {{w}} апта',
    start: 'Бастау',
    variant: { strength: 'Күш', volume: 'Көлем' },
    variantHint: {
      strength: '3 сет. Апта бойынша толқын: 6–8, 4–5, 2–3 рет, кейін жеңіл апта.',
      volume: '5 және одан көп сет. Бір ай 10 реттен, кейін 9 және 8 — көлем өседі.',
    },
  },
  start: {
    title: 'Бағдарламаны бастау',
    variant: 'Нұсқа',
    bodyweight: 'Дене салмағы, кг',
    bodyweightHint: 'Турник пен брусьядағы қосымша салмақты есептеу үшін керек',
    recentSet: 'Жуырдағы ауыр сет',
    recentSetHint:
      'Салмақ және шегіне дейін неше рет жасадың — 1ПМ осыдан есептеледі. Турник пен брусьяда — тек қосымша салмақ. Өткізіп жіберуге болады: алғашқы жаттығу көрсетеді.',
    weight: 'Салмақ',
    cta: 'Бағдарламаны бастау',
  },
};
