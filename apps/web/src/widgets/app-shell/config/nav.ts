import { ChartLine, Layers, Utensils, Zap } from 'lucide-react';

/** Sections of the bottom navigation; «Питание» joined with task 043. */
export const NAV_ITEMS = [
  { to: '/', label: 'nav.today', icon: Zap, exact: true },
  { to: '/programs', label: 'nav.programs', icon: Layers, exact: false },
  { to: '/nutrition', label: 'nav.nutrition', icon: Utensils, exact: false },
  { to: '/progress', label: 'nav.progress', icon: ChartLine, exact: false },
] as const;
