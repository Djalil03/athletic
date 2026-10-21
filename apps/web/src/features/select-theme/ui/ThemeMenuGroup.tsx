import { Monitor, Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useThemeMode } from '@/shared/lib';
import { MenuRadioGroup } from '@/shared/ui';

/** System / light / dark inside the profile menu; the choice survives a reload. */
export function ThemeMenuGroup() {
  const { t } = useTranslation();
  const [mode, setMode] = useThemeMode();
  return (
    <MenuRadioGroup
      label={t('theme.label')}
      value={mode}
      onChange={setMode}
      options={[
        { value: 'system', label: t('theme.system'), icon: <Monitor size={18} aria-hidden /> },
        { value: 'light', label: t('theme.light'), icon: <Sun size={18} aria-hidden /> },
        { value: 'dark', label: t('theme.dark'), icon: <Moon size={18} aria-hidden /> },
      ]}
    />
  );
}
