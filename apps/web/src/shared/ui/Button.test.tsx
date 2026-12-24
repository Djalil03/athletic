import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from './Button';

describe('Button inside a form (task 063)', () => {
  it('sends the form only when it says type="submit"', async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button>Удалить</Button>
        <Button variant="primary" type="submit">
          Сохранить
        </Button>
      </form>,
    );
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Удалить' }));
    expect(onSubmit).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Сохранить' }));
    expect(onSubmit).toHaveBeenCalledOnce();
  });

  it('Enter in a field still sends it, through the submit button', () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <input aria-label="Имя" />
        <Button>Добавить меру</Button>
        <Button type="submit">Сохранить</Button>
      </form>,
    );
    fireEvent.submit(screen.getByLabelText('Имя').closest('form') as HTMLFormElement);
    expect(onSubmit).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Добавить меру' }).getAttribute('type')).toBe(
      'button',
    );
  });

  it('a link made a button is left alone', () => {
    render(
      <Button asChild>
        <a href="/x">Дальше</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Дальше' }).getAttribute('type')).toBeNull();
  });
});
