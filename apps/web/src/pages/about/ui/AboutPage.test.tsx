import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AboutPage } from './AboutPage';

describe('AboutPage', () => {
  it('credits Open Food Facts under the ODbL, with the links', () => {
    render(<AboutPage />);
    expect(screen.getByRole('heading', { name: 'О приложении' })).toBeTruthy();
    const line = screen.getByText(/Данные о продуктах:/);
    expect(line.textContent).toBe('Данные о продуктах: Open Food Facts, лицензия ODbL');
    expect(screen.getByRole('link', { name: 'Open Food Facts' }).getAttribute('href')).toBe(
      'https://world.openfoodfacts.org',
    );
    expect(screen.getByRole('link', { name: 'ODbL' }).getAttribute('href')).toContain('odbl');
  });
});
