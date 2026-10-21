export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <svg viewBox="0 0 32 32" className="size-7" aria-hidden>
        <circle cx="16" cy="16" r="15" fill="var(--color-plate-red)" />
        <circle
          cx="16"
          cy="16"
          r="9"
          fill="none"
          stroke="var(--color-floor)"
          strokeWidth="2"
          opacity=".35"
        />
        <circle cx="16" cy="16" r="3.2" fill="var(--color-floor)" />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight">Athletic</span>
    </span>
  );
}
