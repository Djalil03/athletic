import { useTranslation } from 'react-i18next';
import { Button } from './Button';
import { Sheet } from './Sheet';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Throw my form away and open what is saved now. */
  onOpenNew: () => void;
  /** Save my form over it. */
  onOverwrite: () => void;
  busy?: boolean;
}

/** The admin's save met a newer record (task 063): take theirs or write mine, never by accident. */
export function ChangedMeanwhileSheet({ open, onOpenChange, onOpenNew, onOverwrite, busy }: Props) {
  const { t } = useTranslation();
  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('changedMeanwhile.title')}
      description={t('changedMeanwhile.text')}
      closeLabel={t('adminUi.cancel')}
      footer={
        <div className="flex flex-col gap-2">
          <Button variant="primary" block disabled={busy} onClick={onOpenNew}>
            {t('changedMeanwhile.openNew')}
          </Button>
          <Button variant="secondary" block disabled={busy} onClick={onOverwrite}>
            {t('changedMeanwhile.overwrite')}
          </Button>
        </div>
      }
    >
      <p className="body-sm m-0 text-ink-muted">{t('changedMeanwhile.hint')}</p>
    </Sheet>
  );
}
