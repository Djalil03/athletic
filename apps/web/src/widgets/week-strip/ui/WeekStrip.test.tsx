import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { WeekSessionDto } from '@/shared/api';
import { WeekStrip } from './WeekStrip';

const week: WeekSessionDto[] = [
  { sessionId: 'A', name: 'Турник', status: 'done' },
  { sessionId: 'B', name: 'Брусья', status: 'done' },
  { sessionId: 'legs', name: 'Ноги', status: 'todo' },
  { sessionId: 'arm1', name: 'Арм 1', status: 'skipped' },
  { sessionId: 'arm2', name: 'Арм 2', status: 'todo' },
];

function Strip({ onOpenDone = () => undefined }: { onOpenDone?: (id: string) => void }) {
  const [selected, setSelected] = useState('legs');
  return (
    <>
      <WeekStrip items={week} selected={selected} onSelect={setSelected} onOpenDone={onOpenDone} />
      <output>{selected}</output>
    </>
  );
}

describe('WeekStrip', () => {
  it('the first to do is selected; tapping another one to do selects it', async () => {
    const user = userEvent.setup();
    render(<Strip />);
    const legs = screen.getByRole('button', { name: /Ноги/ });
    const arm2 = screen.getByRole('button', { name: /Арм 2/ });
    expect(legs.getAttribute('aria-pressed')).toBe('true');
    expect(arm2.getAttribute('aria-pressed')).toBe('false');
    await user.click(arm2);
    expect(screen.getByRole('status').textContent).toBe('arm2');
    expect(arm2.getAttribute('aria-pressed')).toBe('true');
  });

  it('a done one opens where it is recorded; a skipped one is not a button', async () => {
    const user = userEvent.setup();
    const onOpenDone = vi.fn();
    render(<Strip onOpenDone={onOpenDone} />);
    await user.click(screen.getByRole('button', { name: 'Брусья: сделана, открыть в ленте' }));
    expect(onOpenDone).toHaveBeenCalledWith('B');
    expect(screen.queryByRole('button', { name: /Арм 1/ })).toBeNull();
    expect(screen.getByText('пропуск')).toBeTruthy();
    // Done ones never become the selection.
    expect(screen.getByRole('status').textContent).toBe('legs');
  });
});
