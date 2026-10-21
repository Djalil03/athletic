import { ChartLine, Layers, Zap } from 'lucide-react';

/**
 * Sections of the bottom navigation. Only the ready ones: nutrition joins here with task 004.
 */
export const NAV_ITEMS = [
  { to: '/', label: 'nav.today', icon: Zap, exact: true },
  { to: '/programs', label: 'nav.programs', icon: Layers, exact: false },
  { to: '/progress', label: 'nav.progress', icon: ChartLine, exact: false },
] as const;
