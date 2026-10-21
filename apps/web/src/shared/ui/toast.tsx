import { CircleAlert, CircleCheck } from 'lucide-react';
import { Toast as T } from 'radix-ui';
import { useSyncExternalStore } from 'react';
import { cn } from '../lib/cn';

/** Short notices ("Saved", a network error). Radix Toast underneath: announced, swipe to dismiss. */

type Tone = 'success' | 'error';
interface Notice {
  id: number;
  text: string;
  tone: Tone;
}

let notices: Notice[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
let next = 0;

export function toast(text: string, tone: Tone = 'success') {
  notices = [...notices.slice(-2), { id: ++next, text, tone }];
  emit();
}

const dismiss = (id: number) => {
  notices = notices.filter((n) => n.id !== id);
  emit();
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Mount once per layout. */
export function Toaster() {
  const current = useSyncExternalStore(subscribe, () => notices);
  return (
    <T.Provider duration={2500} swipeDirection="down">
      {current.map((n) => (
        <T.Root
          key={n.id}
          type={n.tone === 'error' ? 'foreground' : 'background'}
          onOpenChange={(open) => !open && dismiss(n.id)}
          className={cn(
            'label flex items-center gap-2 rounded-pill bg-surface-raised px-5 py-3 text-ink shadow-lg',
            'motion-safe:animate-[toast-in_var(--duration-base)_ease-out] data-[swipe=end]:translate-y-(--radix-toast-swipe-end-y)',
          )}
        >
          {n.tone === 'error' ? (
            <CircleAlert size={20} strokeWidth={2.2} className="text-danger" aria-hidden />
          ) : (
            <CircleCheck size={20} strokeWidth={2.2} className="text-success" aria-hidden />
          )}
          <T.Description>{n.text}</T.Description>
        </T.Root>
      ))}
      <T.Viewport className="fixed inset-x-0 bottom-24 z-50 mx-auto flex w-max max-w-[calc(100vw-2rem)] flex-col items-center gap-2 outline-none sm:bottom-8" />
    </T.Provider>
  );
}
