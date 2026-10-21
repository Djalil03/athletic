import { Layers, Zap } from 'lucide-react';

/**
 * Sections of the bottom navigation. Only the ready ones: progress and nutrition join here
 * when their tasks (003, 004) are done.
 */
export const NAV_ITEMS = [
  { to: '/', label: 'nav.today', icon: Zap, exact: true },
  { to: '/programs', label: 'nav.programs', icon: Layers, exact: false },
] as const;
