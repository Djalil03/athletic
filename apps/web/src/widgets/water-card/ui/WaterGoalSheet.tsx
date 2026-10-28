import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { getGetMeQueryKey, useGetMe, useUpdateMe } from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText, formatKg, parseDecimal } from '@/shared/lib';
import { Button, ErrorNote, Sheet, TextField, toast } from '@/shared/ui';

/** What PATCH /me takes, ml. */
const MIN_ML = 500;
const MAX_ML = 6000;

/**
 * «Цель по воде, л» in the nutrition settings (task 052): one's own goal, or «По весу тела»
 * (33 ml a kg) again. The water queries follow it.
 */
export function WaterGoalSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('water.goalTitle')}
      description={t('water.goalHint')}
      closeLabel={t('week.close')}
    >
      {open && <Form onDone={() => onOpenChange(false)} />}
    </Sheet>
  );
}

function Form({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const locale = currentLocale();
  const qc = useQueryClient();
  const me = useGetMe();
  const update = useUpdateMe();
  const own = me.data?.waterGoalMl ?? null;
  const [value, setValue] = useState(own === null ? '' : formatKg(own / 1000, locale));
  const [invalid, setInvalid] = useState(false);

  const save = async (ml: number | null) => {
    const next = await update.mutateAsync({ data: { waterGoalMl: ml } }).catch(() => null);
    if (!next) return;
    qc.setQueryData(getGetMeQueryKey(), next);
    // The goal of every day shown follows.
    void qc.invalidateQueries({
      predicate: (q) => String(q.queryKey[0]).startsWith('/api/me/water/'),
    });
    toast(t('water.saved'));
    onDone();
  };

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const litres = parseDecimal(value);
        const ml = Math.round(litres * 1000);
        if (Number.isNaN(litres) || ml < MIN_ML || ml > MAX_ML) {
          setInvalid(true);
          return;
        }
        void save(ml);
      }}
    >
      <TextField
        label={t('water.goal')}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
          setInvalid(false);
        }}
        error={invalid ? t('water.goalRange') : undefined}
      />
      {update.error ? <ErrorNote>{errorText(t, update.error)}</ErrorNote> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" loading={update.isPending}>
          {t('water.save')}
        </Button>
        {own !== null && (
          <Button type="button" variant="ghost" onClick={() => void save(null)}>
            {t('water.byWeight')}
          </Button>
        )}
      </div>
    </form>
  );
}
