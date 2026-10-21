import { useBlocker } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { LegacyButton } from './legacy/LegacyButton';

/**
 * While `when` is true: leaving the page in the app asks first, closing or reloading the tab
 * gets the browser's own warning.
 */
export function UnsavedChangesGuard({ when }: { when: boolean }) {
  const { t } = useTranslation();
  const blocker = useBlocker({
    shouldBlockFn: () => when,
    enableBeforeUnload: () => when,
    withResolver: true,
  });
  if (blocker.status !== 'blocked') return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-floor/70 p-4 sm:place-items-center">
      <div
        role="alertdialog"
        aria-labelledby="unsaved-title"
        className="flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-mat-raised p-6"
      >
        <p id="unsaved-title" className="font-display text-lg font-semibold">
          {t('adminUi.unsavedTitle')}
        </p>
        <p className="text-sm text-dust">{t('adminUi.unsavedHint')}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <LegacyButton variant="quiet" onClick={blocker.reset} autoFocus>
            {t('adminUi.stay')}
          </LegacyButton>
          <LegacyButton onClick={blocker.proceed}>{t('adminUi.leave')}</LegacyButton>
        </div>
      </div>
    </div>
  );
}
