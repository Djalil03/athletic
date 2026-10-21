import { useSyncExternalStore } from 'react';

/** Short confirmations ("Saved"). One at a time; disappears by itself. */

let message: { id: number; text: string } | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setTimeout> | undefined;

function emit() {
  listeners.forEach((l) => l());
}

export function toast(text: string) {
  message = { id: Date.now(), text };
  emit();
  clearTimeout(timer);
  timer = setTimeout(() => {
    message = null;
    emit();
  }, 2500);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function Toaster() {
  const current = useSyncExternalStore(subscribe, () => message);
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4"
    >
      {current && (
        <p
          key={current.id}
          className="rounded-full bg-chalk px-5 py-2.5 text-sm font-semibold text-floor shadow-[0_8px_32px_rgba(0,0,0,0.45)] motion-safe:animate-[toast-in_160ms_ease-out]"
        >
          {current.text}
        </p>
      )}
    </div>
  );
}
