const base = 'size-4';

export const ChevronUp = () => (
  <svg
    viewBox="0 0 16 16"
    className={base}
    aria-hidden
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <path d="M3.5 10 8 5.5 12.5 10" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const ChevronDown = () => (
  <svg
    viewBox="0 0 16 16"
    className={base}
    aria-hidden
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <path d="M3.5 6 8 10.5 12.5 6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const Cross = () => (
  <svg
    viewBox="0 0 16 16"
    className={base}
    aria-hidden
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
  >
    <path d="m4 4 8 8M12 4l-8 8" strokeLinecap="round" />
  </svg>
);

/** Six dots: "grab here to drag". */
export const Grip = () => (
  <svg viewBox="0 0 16 16" className={base} aria-hidden fill="currentColor">
    {[4, 8, 12].flatMap((y) =>
      [6, 10].map((x) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.2" />),
    )}
  </svg>
);
