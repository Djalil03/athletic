import { useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { invalidateDiary, macrosText } from '@/entities/nutrition';
import {
  addFoodEntry,
  createOwnFood,
  getListFrequentFoodsQueryKey,
  pinFood,
  useListFrequentFoods,
  useParseMeal,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatKg, formatNumber, localIsoDate, parseDecimal } from '@/shared/lib';
import {
  Badge,
  Button,
  ErrorNote,
  IconButton,
  Skeleton,
  TextArea,
  TextField,
  toast,
} from '@/shared/ui';
import {
  CONFIRM_GRAMS,
  DEFAULT_EXAMPLE_KEYS,
  dishNameOf,
  lineOf,
  MAX_GRAMS,
  per100Of,
  stepGrams,
  switchForm,
  totalOf,
  withGrams,
  writable,
  type SayLine,
} from '../model/say';

const MAX_TEXT = 300;
const formKey = (form: 'dry' | 'cooked') => (form === 'dry' ? 'say.formDry' : 'say.formCooked');
/** «Частое» of the meal as examples: 3 to 5 (SPEC app-v2 N3). */
const EXAMPLES = { min: 3, max: 5 } as const;

/**
 * «Словами» (task 056, SPEC app-v2 N3): the meal as one says it — «Посчитать» (or Ctrl+Enter, or
 * an example) reads it on the server (055) into lines with grams to set, «примерно» where it is an
 * estimate, «Не нашли …» with «Создать своё»; then «Добавить в «{приём}»» writes a line each, or
 * «Сохранить как моё блюдо» keeps the whole as a dish pinned in this meal's «Частое».
 */
export function SayFood({
  mealId,
  mealTitle,
  date,
  onCreate,
  onDone,
}: {
  mealId: string;
  mealTitle: string;
  /** The day shown, YYYY-MM-DD. */
  date: string;
  /** «Создать своё» for a line not found: the own-food form with this name (044). */
  onCreate: (name: string) => void;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const qc = useQueryClient();
  const parse = useParseMeal();
  const frequent = useListFrequentFoods({ mealId });
  const [text, setText] = useState('');
  const [said, setSaid] = useState('');
  const [lines, setLines] = useState<SayLine[] | null>(null);
  const [mode, setMode] = useState<'ai' | 'basic'>('ai');
  const [confirm, setConfirm] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [dishName, setDishName] = useState<string | null>(null);

  const names = (frequent.data ?? []).map((f) => f.food.name.toLocaleLowerCase(locale));
  const examples = (
    names.length >= EXAMPLES.min ? names : DEFAULT_EXAMPLE_KEYS.map((k) => t(k))
  ).slice(0, EXAMPLES.max);

  const run = async (phrase: string) => {
    const words = phrase.trim();
    if (!words) return;
    setText(words);
    setFailure(null);
    setConfirm(null);
    setDishName(null);
    // The day of the limit is the local today (task 058), whatever day the diary shows.
    const res = await parse
      .mutateAsync({ data: { text: words, date: localIsoDate() } })
      .catch((e: unknown) => {
        setFailure(errorText(t, e));
        return null;
      });
    if (!res) return;
    setSaid(words);
    setMode(res.mode);
    setLines(res.items.map(lineOf));
  };

  const change = (key: string, update: (l: SayLine) => SayLine) =>
    setLines((ls) => ls && ls.map((l) => (l.key === key ? update(l) : l)));

  /** The food of a line: the base one, or — for an estimate — one's own made once from it. */
  const foodOf = async (line: SayLine): Promise<string> => {
    if (line.foodId) return line.foodId;
    if (line.createdFoodId) return line.createdFoodId;
    // Marked as a guess (058); the same name again is the food made the first time.
    const food = await createOwnFood({
      name: line.name,
      ...per100Of(line),
      measures: [],
      estimate: true,
    });
    change(line.key, (l) => ({ ...l, createdFoodId: food.id }));
    return food.id;
  };

  const add = async (confirmed = false) => {
    const list = writable(lines ?? []);
    const big = list.find((l) => l.grams > CONFIRM_GRAMS);
    if (big && !confirmed) {
      setConfirm(big.grams);
      return;
    }
    setBusy(true);
    setFailure(null);
    try {
      for (const line of list) {
        await addFoodEntry({
          clientId: line.clientId,
          date,
          mealId,
          foodId: await foodOf(line),
          grams: line.grams,
          ...(line.grams > CONFIRM_GRAMS && { confirm: true }),
        });
      }
      await invalidateDiary(qc);
      toast(t('addFood.added', { meal: mealTitle }));
      onDone();
    } catch (e) {
      setFailure(errorText(t, e));
    } finally {
      setBusy(false);
    }
  };

  const saveDish = async (e: FormEvent) => {
    e.preventDefault();
    const name = (dishName ?? '').trim();
    if (!name) return;
    setBusy(true);
    setFailure(null);
    try {
      const ingredients = [];
      for (const line of writable(lines ?? []))
        ingredients.push({ foodId: await foodOf(line), grams: line.grams });
      const dish = await createOwnFood({ name, ingredients });
      // Straight into this meal's «Частое» (SPEC app-v2 N6).
      await pinFood({ mealId, foodId: dish.id });
      await qc.invalidateQueries({ queryKey: getListFrequentFoodsQueryKey({ mealId }) });
      toast(t('say.dishSaved', { name: dish.name }));
      setDishName(null);
    } catch (err) {
      setFailure(errorText(t, err));
    } finally {
      setBusy(false);
    }
  };

  const total = lines ? totalOf(lines) : null;
  const count = lines ? writable(lines).length : 0;

  return (
    <div className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void run(text);
        }}
      >
        <TextArea
          label={t('say.label')}
          placeholder={t('say.placeholder')}
          value={text}
          rows={3}
          maxLength={MAX_TEXT}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            // Ctrl+Enter (⌘+Enter) counts; Enter alone is a new line.
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void run(text);
            }
          }}
        />
        <ul className="m-0 flex list-none flex-wrap gap-2 p-0" aria-label={t('say.examples')}>
          {examples.map((x) => (
            <li key={x}>
              <button
                type="button"
                onClick={() => void run(x)}
                className="body-sm min-h-10 cursor-pointer rounded-pill bg-surface-sunken px-3 text-ink hover:shadow-[inset_0_0_0_1px_var(--line)]"
              >
                {x}
              </button>
            </li>
          ))}
        </ul>
        <Button
          type="submit"
          variant="secondary"
          className="self-start"
          disabled={!text.trim()}
          loading={parse.isPending}
          loadingText={t('say.loading')}
        >
          {t('say.calc')}
        </Button>
      </form>

      {failure && <ErrorNote>{failure}</ErrorNote>}

      {parse.isPending ? (
        <div className="flex flex-col gap-2">
          <Skeleton className="h-16" label={t('say.loading')} />
          <Skeleton className="h-16" label={t('say.loading')} />
        </div>
      ) : (
        lines && (
          <section aria-label={said} className="flex flex-col gap-3">
            {mode === 'basic' && (
              <p className="caption m-0 text-ink-muted">
                <span className="label">{t('say.basic')}</span> · {t('say.basicHint')}
              </p>
            )}
            {lines.length === 0 && <p className="body-sm m-0 text-ink-muted">{t('say.empty')}</p>}
            <ul className="m-0 flex list-none flex-col gap-2 p-0">
              {lines.map((l) =>
                l.source === 'unknown' ? (
                  <li
                    key={l.key}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-sunken px-3 py-2"
                  >
                    <span className="body-sm min-w-0">{t('say.notFound', { text: l.text })}</span>
                    <span className="flex items-center gap-1">
                      <Button variant="ghost" onClick={() => onCreate(l.name)}>
                        {t('say.createOwn')}
                      </Button>
                      <IconButton
                        aria-label={t('say.remove', { name: l.text })}
                        onClick={() => setLines((ls) => ls && ls.filter((x) => x.key !== l.key))}
                      >
                        <X size={18} strokeWidth={2.4} aria-hidden />
                      </IconButton>
                    </span>
                  </li>
                ) : (
                  <li
                    key={l.key}
                    className="flex flex-col gap-2 rounded-lg bg-surface-sunken px-3 py-2"
                  >
                    <div className="flex items-center gap-2">
                      <span className="body min-w-0 flex-1">{l.name}</span>
                      {l.form && l.alternative && (
                        <button
                          type="button"
                          aria-label={t('say.formSwitch', {
                            name: l.name,
                            form: t(formKey(l.form)),
                            other: t(formKey(l.alternative.form)),
                          })}
                          onClick={() => change(l.key, switchForm)}
                          className="body-sm min-h-10 cursor-pointer rounded-pill bg-surface px-3 text-ink shadow-sm hover:shadow-[inset_0_0_0_1px_var(--line)]"
                        >
                          {t(formKey(l.form))}
                        </button>
                      )}
                      {(l.source === 'estimate' || l.amountEstimated) && (
                        <Badge>{t('say.approx')}</Badge>
                      )}
                      <IconButton
                        aria-label={t('say.remove', { name: l.name })}
                        onClick={() => setLines((ls) => ls && ls.filter((x) => x.key !== l.key))}
                      >
                        <X size={18} strokeWidth={2.4} aria-hidden />
                      </IconButton>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-1" role="group" aria-label={l.name}>
                        <IconButton
                          variant="raised"
                          tabIndex={-1}
                          aria-label={t('say.less', { name: l.name })}
                          onClick={() => change(l.key, (x) => withGrams(x, stepGrams(x.grams, -1)))}
                        >
                          <Minus size={18} strokeWidth={2.4} aria-hidden />
                        </IconButton>
                        <input
                          inputMode="numeric"
                          autoComplete="off"
                          aria-label={t('say.grams', { name: l.name })}
                          value={formatKg(l.grams, locale)}
                          onChange={(e) => {
                            const g = parseDecimal(e.target.value);
                            if (Number.isFinite(g) && g >= 0 && g <= MAX_GRAMS)
                              change(l.key, (x) => withGrams(x, g));
                          }}
                          className="numeral-md h-10 w-[4.2em] rounded-md bg-surface text-center text-base text-ink shadow-sm"
                        />
                        <span className="caption text-ink-muted" aria-hidden>
                          {t('say.g')}
                        </span>
                        <IconButton
                          variant="raised"
                          tabIndex={-1}
                          aria-label={t('say.more', { name: l.name })}
                          onClick={() => change(l.key, (x) => withGrams(x, stepGrams(x.grams, 1)))}
                        >
                          <Plus size={18} strokeWidth={2.4} aria-hidden />
                        </IconButton>
                      </span>
                      <span className="body-sm text-ink-muted tabular-nums">
                        {macrosText(l, t, locale)}
                      </span>
                    </div>
                  </li>
                ),
              )}
            </ul>

            {total && count > 0 && (
              <>
                <p className="label m-0 tabular-nums">
                  {t('say.total')}: {macrosText(total, t, locale)}
                </p>
                {confirm !== null ? (
                  <Button
                    variant="primary"
                    size="lg"
                    block
                    loading={busy}
                    onClick={() => void add(true)}
                  >
                    {t('say.confirm', { n: formatNumber(confirm, locale) })}
                  </Button>
                ) : (
                  <Button
                    variant="primary"
                    size="lg"
                    block
                    loading={busy}
                    onClick={() => void add()}
                  >
                    {t('say.add', { meal: mealTitle })}
                  </Button>
                )}
                {dishName === null ? (
                  <Button variant="ghost" block onClick={() => setDishName(dishNameOf(said))}>
                    {t('say.saveDish')}
                  </Button>
                ) : (
                  <form className="flex flex-col gap-2" onSubmit={(e) => void saveDish(e)}>
                    <TextField
                      label={t('say.dishName')}
                      value={dishName}
                      maxLength={80}
                      autoFocus
                      onChange={(e) => setDishName(e.target.value)}
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      loading={busy}
                      disabled={!dishName.trim()}
                    >
                      {t('say.save')}
                    </Button>
                  </form>
                )}
              </>
            )}
          </section>
        )
      )}
    </div>
  );
}
