import type { ReactNode } from 'react';

/** A failed request or a rule the user broke, said in words (role=alert reads it out). */
export function ErrorNote({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="body-sm m-0 rounded-md bg-danger-soft px-4 py-3 text-ink">
      {children}
    </p>
  );
}
