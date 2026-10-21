import { useNavigate } from '@tanstack/react-router';
import { Dumbbell, LogOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useSession } from '@/entities/session';
import { useSignOut } from '@/features/auth';
import { LanguageMenuGroup } from '@/features/select-language';
import { ThemeMenuGroup } from '@/features/select-theme';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '@/shared/ui';

/** As in the app (widgets cannot share it), with the way back to training instead of the admin link. */
export function ProfileMenu() {
  const { t } = useTranslation();
  const session = useSession();
  const signOut = useSignOut();
  const navigate = useNavigate();
  const name = session?.user.displayName || session?.user.email || '';
  return (
    <Menu
      trigger={
        <button
          type="button"
          aria-label={t('profile.menu')}
          className="label grid size-10 place-items-center rounded-pill bg-surface-sunken text-ink"
        >
          {name.charAt(0).toUpperCase()}
        </button>
      }
    >
      <MenuLabel>{name}</MenuLabel>
      <MenuSeparator />
      <ThemeMenuGroup />
      <MenuSeparator />
      <LanguageMenuGroup />
      <MenuSeparator />
      <MenuItem
        onSelect={() => void navigate({ to: '/' })}
        icon={<Dumbbell size={18} aria-hidden />}
      >
        {t('adminUi.backToApp')}
      </MenuItem>
      <MenuItem onSelect={signOut} icon={<LogOut size={18} aria-hidden />}>
        {t('nav.signOut')}
      </MenuItem>
    </Menu>
  );
}
