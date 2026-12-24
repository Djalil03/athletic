import { useBlocker } from '@tanstack/react-router';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';

/**
 * While `when` is true: leaving the page in the app asks first, closing or reloading the tab
 * gets the browser's own warning.
 */
/** `when` can be a function: asked at the moment of leaving, so a save can lift the guard first. */
export function UnsavedChangesGuard({ when }: { when: boolean | (() => boolean) }) {
  const asked = () => (typeof when === 'function' ? when() : when);
  const { t } = useTranslation();
  const blocker = useBlocker({
    shouldBlockFn: asked,
    enableBeforeUnload: asked,
    withResolver: true,
  });
  if (blocker.status !== 'blocked') return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-end bg-surface-sunken p-4 sm:place-items-center">
      <div
        role="alertdialog"
        aria-labelledby="unsaved-title"
        className="flex w-full max-w-sm flex-col gap-4 rounded-3xl bg-surface-sunken p-6"
      >
        <p id="unsaved-title" className="heading">
          {t('adminUi.unsavedTitle')}
        </p>
        <p className="text-sm text-ink-muted">{t('adminUi.unsavedHint')}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={blocker.reset} autoFocus>
            {t('adminUi.stay')}
          </Button>
          <Button variant="primary" onClick={blocker.proceed}>
            {t('adminUi.leave')}
          </Button>
        </div>
      </div>
    </div>
  );
}
