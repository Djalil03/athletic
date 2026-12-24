import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Sheet, TextField, toast } from '@/shared/ui';

/** The link for a new password, shown once (task 064): the owner copies it and sends it himself. */
export function PasswordLinkSheet({
  open,
  onOpenChange,
  name,
  url,
  expiresAt,
  locale,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  name: string;
  url: string;
  expiresAt: string;
  locale: string;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const until = new Date(expiresAt).toLocaleString(locale, {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      toast(t('adminUsers.linkCopied'));
    } catch {
      // No clipboard (an http address): the field is selected, the owner copies by hand.
      document.querySelector<HTMLInputElement>('#password-link')?.select();
    }
  };
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => {
        if (!next) setCopied(false);
        onOpenChange(next);
      }}
      title={t('adminUsers.linkTitle', { name })}
      description={t('adminUsers.linkText')}
      closeLabel={t('adminUi.cancel')}
      footer={
        <Button variant="primary" block onClick={() => void copy()}>
          {copied ? <Check size={18} aria-hidden /> : <Copy size={18} aria-hidden />}
          {t('adminUsers.linkCopy')}
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <TextField
          id="password-link"
          label={t('adminUsers.linkLabel')}
          value={url}
          readOnly
          onFocus={(e) => e.currentTarget.select()}
        />
        <p className="body-sm m-0 text-ink-muted">{t('adminUsers.linkExpires', { date: until })}</p>
      </div>
    </Sheet>
  );
}
