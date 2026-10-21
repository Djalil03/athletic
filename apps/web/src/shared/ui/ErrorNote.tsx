import type { ReactNode } from 'react';

export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-xl border border-plate-red/50 bg-plate-red/10 px-4 py-3 text-sm text-chalk"
    >
      {children}
    </p>
  );
}
