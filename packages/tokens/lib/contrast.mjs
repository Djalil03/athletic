// WCAG 2.x contrast of the token pairs the design system promises (task 006, section 1).

/** Text / mark tokens, the backgrounds they sit on, the minimum ratio. */
export const CONTRAST_PAIRS = [
  { fg: ['ink', 'ink-muted'], bg: ['bg', 'surface', 'surface-raised', 'surface-sunken'], min: 4.5 },
  { fg: ['accent-ink'], bg: ['bg', 'surface', 'surface-sunken', 'accent-soft'], min: 4.5 },
  { fg: ['danger'], bg: ['surface', 'danger-soft'], min: 4.5 },
  { fg: ['on-accent'], bg: ['accent'], min: 4.5 },
  { fg: ['on-primary'], bg: ['primary'], min: 4.5 },
  {
    fg: [
      'line-strong',
      'focus',
      'phase-accumulation',
      'phase-intensification',
      'phase-realization',
      'phase-deload',
    ],
    bg: ['bg', 'surface', 'surface-sunken'],
    min: 3,
  },
  // The body map (task 030): a lit muscle's outline against the unlit muscles and the body, and
  // the primary fill against the card it sits on.
  { fg: ['accent-ink'], bg: ['surface', 'surface-sunken', 'line'], min: 3 },
  { fg: ['accent'], bg: ['surface'], min: 3 },
];

/** `#rgb`, `#rrggbb`, `rgb()` / `rgba()` → [r, g, b, a]. */
export function parseColor(value) {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value);
  if (hex) {
    const h = hex[1].length === 3 ? [...hex[1]].map((c) => c + c).join('') : hex[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)).concat(1);
  }
  const rgb = /^rgba?\(([^)]+)\)$/i.exec(value);
  if (rgb) {
    const [r, g, b, a = 1] = rgb[1].split(',').map((x) => Number(x.trim()));
    return [r, g, b, a];
  }
  throw new Error(`Unsupported colour ${value}`);
}

const channel = (c) => {
  const x = c / 255;
  return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};
const luminance = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);

export function contrastRatio(a, b) {
  const [hi, lo] = [luminance(parseColor(a)), luminance(parseColor(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Every failing pair of one theme: `{ fg, bg, ratio, min }`; empty when all pass. */
export function contrastFailures(colors) {
  const failures = [];
  for (const { fg, bg, min } of CONTRAST_PAIRS) {
    for (const f of fg) {
      for (const b of bg) {
        if (!colors[f] || !colors[b]) throw new Error(`Missing colour token ${colors[f] ? b : f}`);
        if (parseColor(colors[b])[3] < 1) throw new Error(`Background ${b} must be opaque`);
        const ratio = contrastRatio(colors[f], colors[b]);
        if (ratio < min) failures.push({ fg: f, bg: b, ratio: Math.round(ratio * 100) / 100, min });
      }
    }
  }
  return failures;
}
