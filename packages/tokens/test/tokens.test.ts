import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { contrastFailures, contrastRatio } from '../lib/contrast.mjs';
import { loadAll } from '../lib/tokens.mjs';

const root = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const read = (p: string) => readFileSync(root(p), 'utf8');

/** `selector { decl; … }` blocks → { normalised selector: { property: value } }. */
function parseCss(css: string): Record<string, Record<string, string>> {
  const out: Record<string, Record<string, string>> = {};
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, sel, body] of clean.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const selector = sel
      .trim()
      .replace(/\s*,\s*/g, ', ')
      .replace(/\s+/g, ' ');
    const decls = (out[selector] ??= {});
    for (const decl of body.split(';')) {
      const i = decl.indexOf(':');
      if (i > 0)
        decls[decl.slice(0, i).trim()] = decl
          .slice(i + 1)
          .trim()
          .replace(/\s+/g, ' ');
    }
  }
  return out;
}

beforeAll(() => {
  execFileSync(process.execPath, [root('lib/build.mjs')]);
});

describe('generated CSS', () => {
  it('has the same variables and values as docs/design/reference/tokens.css', () => {
    const reference = parseCss(read('../../docs/design/reference/tokens.css'));
    const generated = parseCss(read('dist/tokens.css') + read('dist/typography.css'));
    expect(generated).toEqual(reference);
  });

  it('ties a Tailwind utility to every colour, radius and shadow', async () => {
    const tailwind = read('dist/tailwind.css');
    const { light } = await loadAll();
    for (const t of light.filter((x) => ['color', 'radius', 'shadow'].includes(x.path[0]))) {
      const name = t.path[0] === 'color' ? `color-${t.name}` : t.name;
      expect(tailwind).toContain(`--${name}: var(--${t.name});`);
    }
    expect(tailwind).toContain('--color-*: initial;');
  });

  it('exposes typed values for JS', async () => {
    const { tokens } = await import('../dist/tokens.js');
    expect(tokens.color.light.primary).toBe(tokens.color.light.ink);
    expect(tokens.color.dark['on-primary']).toBe(tokens.color.dark.bg);
    expect(tokens.radius.xl).toBe('28px');
  });
});

describe('contrast (WCAG)', () => {
  it.each(['light', 'dark'] as const)('every promised pair passes in %s', async (theme) => {
    const all = await loadAll();
    const colors = Object.fromEntries(
      all[theme].filter((t) => t.path[0] === 'color').map((t) => [t.name, t.value as string]),
    );
    expect(contrastFailures(colors)).toEqual([]);
  });

  it('measures like WCAG', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#ffffff')).toBeCloseTo(4.48, 2);
  });

  it('reports a failing pair', async () => {
    const { light } = await loadAll();
    const colors = Object.fromEntries(
      light.filter((t) => t.path[0] === 'color').map((t) => [t.name, t.value as string]),
    );
    const failures = contrastFailures({ ...colors, 'ink-muted': '#c0c4cc' });
    expect(failures.map((f) => `${f.fg}/${f.bg}`)).toContain('ink-muted/surface');
  });
});
