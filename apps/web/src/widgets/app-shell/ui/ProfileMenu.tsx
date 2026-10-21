import { useNavigate } from '@tanstack/react-router';
import { LogOut, Settings } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isAdmin, useSession } from '@/entities/session';
import { useSignOut } from '@/features/auth';
import { RestTimerMenuItem } from '@/features/rest-timer';
import { LanguageMenuGroup } from '@/features/select-language';
import { ThemeMenuGroup } from '@/features/select-theme';
import { Menu, MenuItem, MenuLabel, MenuSeparator } from '@/shared/ui';

/** The round button with the user's initial: theme, language, the admin area, sign out. */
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
      <RestTimerMenuItem />
      <MenuSeparator />
      {isAdmin(session) && (
        <MenuItem
          onSelect={() => void navigate({ to: '/admin' })}
          icon={<Settings size={18} aria-hidden />}
        >
          {t('nav.admin')}
        </MenuItem>
      )}
      <MenuItem onSelect={signOut} icon={<LogOut size={18} aria-hidden />}>
        {t('nav.signOut')}
      </MenuItem>
    </Menu>
  );
}
