import { cn } from '../lib/cn';

/**
 * A block still loading (task 053): its shape in the sunken surface, softly pulsing — a slow
 * request holds only its own block. Without motion it simply stands.
 */
export function Skeleton({ className, label }: { className?: string; label: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className={cn('rounded-xl bg-surface-sunken motion-safe:animate-pulse', className)}
    />
  );
}
