import { Timer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { MenuCheckboxItem } from '@/shared/ui';
import { setRestTimerOn, useRestTimerOn } from '../model/setting';

/** "Секундомер отдыха" in the profile menu. */
export function RestTimerMenuItem() {
  const { t } = useTranslation();
  const on = useRestTimerOn();
  return (
    <MenuCheckboxItem
      checked={on}
      onChange={setRestTimerOn}
      icon={<Timer size={18} strokeWidth={2.2} aria-hidden />}
    >
      {t('notebook.restTimer')}
    </MenuCheckboxItem>
  );
}
