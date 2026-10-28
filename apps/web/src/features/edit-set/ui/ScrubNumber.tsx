import { useRef, type ReactNode } from 'react';
import { cn } from '@/shared/lib';

/** One step per this much of a drag (SPEC app-v2 W3). */
export const SCRUB_STEP_PX = 22;
/** Less than this is a tap, not a drag. */
const TAP_SLOP_PX = 6;

const tick = () => {
  try {
    navigator.vibrate?.(5);
  } catch {
    /* no vibration here */
  }
};

/**
 * A big number of «Фокус» (W3): a tap opens the edit sheet, a drag up or down moves it by a step
 * every 22 px with a light buzz. The keyboard: Enter opens, ↑ / ↓ step. `touch-action: none`, so
 * the drag is not a scroll; it is marked so the screen's swipe leaves it alone.
 */
export function ScrubNumber({
  label,
  children,
  onSteps,
  onTap,
  className,
}: {
  /** Says what it is and that it can be changed ("Вес 50 кг"). */
  label: string;
  children: ReactNode;
  /** Steps up (+) or down (−) since the last call. */
  onSteps: (steps: number) => void;
  onTap: () => void;
  className?: string;
}) {
  const drag = useRef<{ y: number; applied: number; moved: boolean } | null>(null);
  return (
    <button
      type="button"
      data-scrub
      aria-label={label}
      aria-haspopup="dialog"
      className={cn('cursor-ns-resize touch-none select-none', className)}
      onPointerDown={(e) => {
        drag.current = { y: e.clientY, applied: 0, moved: false };
        e.currentTarget.setPointerCapture?.(e.pointerId);
      }}
      onPointerMove={(e) => {
        const d = drag.current;
        if (!d) return;
        const dy = d.y - e.clientY;
        if (Math.abs(dy) > TAP_SLOP_PX) d.moved = true;
        const steps = Math.trunc(dy / SCRUB_STEP_PX);
        if (steps !== d.applied) {
          onSteps(steps - d.applied);
          d.applied = steps;
          tick();
        }
      }}
      onPointerUp={() => {
        const d = drag.current;
        drag.current = null;
        if (d && !d.moved) onTap();
      }}
      onPointerCancel={() => {
        drag.current = null;
      }}
      // Pointer taps are handled above; a click with no pointer (Enter, Space) opens too.
      onClick={(e) => {
        if (e.detail === 0) onTap();
      }}
      onKeyDown={(e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          onSteps(e.key === 'ArrowUp' ? 1 : -1);
        }
      }}
    >
      {children}
    </button>
  );
}
