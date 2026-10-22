import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn, mediaUrl } from '@/shared/lib';

const SWAP_MS = 1500;

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * The two positions of the movement (task 027): side by side from 640px; on a phone one at a
 * time — a tap switches, dots show which. They swap by themselves every 1.5 s until the athlete
 * takes over, never with reduced motion.
 */
export function ExercisePhotos({ images, name }: { images: string[]; name: string }) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(0);
  const [auto, setAuto] = useState(() => images.length > 1 && !prefersReducedMotion());
  useEffect(() => {
    if (!auto) return;
    const timer = window.setInterval(() => setShown((i) => (i + 1) % images.length), SWAP_MS);
    return () => window.clearInterval(timer);
  }, [auto, images.length]);
  if (images.length === 0) return null;

  const labelOf = (i: number) =>
    images.length === 2 ? t(i === 0 ? 'card.start' : 'card.end') : String(i + 1);
  const show = (i: number) => {
    setAuto(false);
    setShown(i);
  };

  return (
    <figure className="m-0 flex flex-col gap-2">
      <div className="grid gap-3 sm:grid-cols-2">
        {images.map((src, i) => (
          <div
            key={src}
            className={cn('flex-col gap-1.5 sm:flex', i === shown ? 'flex' : 'hidden')}
          >
            <button
              type="button"
              onClick={() => show((i + 1) % images.length)}
              aria-label={`${name}: ${labelOf(i)}`}
              className="block cursor-pointer overflow-hidden rounded-lg bg-surface-sunken sm:cursor-default"
            >
              <img
                src={mediaUrl(src)}
                alt=""
                width={640}
                height={427}
                className="aspect-[3/2] w-full object-cover"
              />
            </button>
            <span className="caption text-ink-muted">{labelOf(i)}</span>
          </div>
        ))}
      </div>
      {images.length > 1 && (
        <div className="flex justify-center gap-1 sm:hidden">
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={labelOf(i)}
              aria-pressed={i === shown}
              onClick={() => show(i)}
              className="grid size-10 cursor-pointer place-items-center"
            >
              <span
                aria-hidden
                className={cn(
                  'size-2.5 rounded-pill transition-colors duration-(--duration-fast)',
                  i === shown ? 'bg-ink' : 'bg-line-strong',
                )}
              />
            </button>
          ))}
        </div>
      )}
    </figure>
  );
}
