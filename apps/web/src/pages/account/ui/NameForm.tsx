import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { sessionStore } from '@/entities/session';
import { getGetMeQueryKey, useUpdateMe } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, TextField, toast } from '@/shared/ui';

/** «Имя»: what the shell, the menu and the diary call the user (task 064). */
export function NameForm({ name }: { name: string }) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const update = useUpdateMe();
  const [value, setValue] = useState(name);
  const [problem, setProblem] = useState<string | null>(null);
  const trimmed = value.trim();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!trimmed) {
      setProblem(t('validation.required', { name: t('validation.field.displayName') }));
      return;
    }
    setProblem(null);
    const user = await update.mutateAsync({ data: { displayName: trimmed } }).catch(() => null);
    if (!user) return;
    const current = sessionStore.get();
    if (current) sessionStore.set({ ...current, user });
    await qc.invalidateQueries({ queryKey: getGetMeQueryKey() });
    setValue(user.displayName);
    toast(t('account.nameSaved'));
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
      <TextField
        label={t('account.nameLabel')}
        value={value}
        maxLength={60}
        onChange={(e) => setValue(e.target.value)}
        error={problem ?? undefined}
        autoComplete="given-name"
      />
      {update.error ? <ErrorNote>{errorText(t, update.error)}</ErrorNote> : null}
      <Button
        type="submit"
        variant="secondary"
        className="self-start"
        loading={update.isPending}
        disabled={trimmed === name}
      >
        {t('account.nameSave')}
      </Button>
    </form>
  );
}
