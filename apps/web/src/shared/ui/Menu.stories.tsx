import type { Meta, StoryObj } from '@storybook/react-vite';
import { LogOut, Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { Menu, MenuItem, MenuRadioGroup, MenuSeparator } from './Menu';

const meta = {
  title: 'shared/Menu',
  component: Menu,
  args: { trigger: null, children: null },
} satisfies Meta<typeof Menu>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Profile: Story = {
  render: function Render() {
    const [theme, setTheme] = useState('system');
    const [lang, setLang] = useState('ru');
    return (
      <Menu
        trigger={
          <button
            type="button"
            aria-label="Профиль"
            className="label grid size-10 place-items-center rounded-pill bg-surface-sunken text-ink"
          >
            Д
          </button>
        }
      >
        <MenuRadioGroup
          label="Тема"
          value={theme}
          onChange={setTheme}
          options={[
            { value: 'system', label: 'Как в системе', icon: <Monitor size={18} aria-hidden /> },
            { value: 'light', label: 'Светлая', icon: <Sun size={18} aria-hidden /> },
            { value: 'dark', label: 'Тёмная', icon: <Moon size={18} aria-hidden /> },
          ]}
        />
        <MenuSeparator />
        <MenuRadioGroup
          label="Язык"
          value={lang}
          onChange={setLang}
          options={[
            { value: 'ru', label: 'Русский' },
            { value: 'kk', label: 'Қазақша' },
            { value: 'en', label: 'English' },
          ]}
        />
        <MenuSeparator />
        <MenuItem onSelect={() => undefined} icon={<LogOut size={18} aria-hidden />}>
          Выйти
        </MenuItem>
      </Menu>
    );
  },
};
