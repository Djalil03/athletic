import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { exerciseName } from '@/entities/exercise';
import {
  getListAdminExercisesQueryKey,
  usePublishExercise,
  useListAdminExercises,
} from '@/shared/api';
import { currentLocale } from '@/shared/i18n';
import { errorText } from '@/shared/lib';
import { Button, ErrorNote, Spinner, toast } from '@/shared/ui';

/**
 * «Пользовательские» (task 028): exercises athletes made for themselves, with who made them and
 * how much they use them. «Перенести в каталог» makes one shared; the author keeps the history.
 */
export function UserExercises() {
  const { t } = useTranslation();
  const locale = currentLocale();
  const qc = useQueryClient();
  const list = useListAdminExercises({ source: 'user' });
  const publish = usePublishExercise();

  if (list.error) return <ErrorNote>{errorText(t, list.error)}</ErrorNote>;
  if (!list.data) return <Spinner />;
  if (list.data.length === 0)
    return (
      <p className="py-6 text-center text-sm text-ink-muted">{t('adminUi.noUserExercises')}</p>
    );

  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {list.data.map((e) => (
        <li key={e.id} className="flex flex-col gap-2 rounded-xl bg-surface px-3 py-3">
          <span className="flex flex-col gap-0.5">
            <span className="leading-snug">{exerciseName(e, locale)}</span>
            <span className="text-xs text-ink-muted">
              {e.owner?.displayName || e.owner?.email} · {e.owner?.email} ·{' '}
              {t('adminUi.workouts', { count: e.workouts ?? 0 })}
            </span>
          </span>
          <Button
            variant="secondary"
            className="self-start"
            loading={publish.isPending && publish.variables?.id === e.id}
            loadingText={t('adminUi.saving')}
            onClick={() =>
              void publish
                .mutateAsync({ id: e.id })
                .then(async () => {
                  // Both lists: it leaves this one and joins the catalogue.
                  await qc.invalidateQueries({ queryKey: getListAdminExercisesQueryKey() });
                  toast(t('adminUi.published'));
                })
                .catch((error: unknown) => toast(errorText(t, error), 'error'))
            }
          >
            {t('adminUi.publish')}
          </Button>
        </li>
      ))}
    </ul>
  );
}
