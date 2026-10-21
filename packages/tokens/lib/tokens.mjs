// Loads the DTCG sources with Style Dictionary and returns resolved tokens per theme.
// Shared by the build (lib/build.mjs) and the tests, so both see exactly the same values.
import { fileURLToPath } from 'node:url';
import StyleDictionary from 'style-dictionary';
import { getReferences, usesReferences } from 'style-dictionary/utils';

export const THEMES = ['light', 'dark'];
const SRC = fileURLToPath(new URL('../src/', import.meta.url));

/**
 * CSS variable name of a token path: colours drop their group (`color.ink` → `ink`), so does
 * `effect` (`--glass-blur`); everything else joins the path (`space.4` → `space-4`).
 */
export function varName(path) {
  if (path[0] === 'color' || path[0] === 'effect') return path.slice(1).join('-');
  return path.join('-');
}

StyleDictionary.registerTransform({
  name: 'athletic/name',
  type: 'name',
  transform: (token) => varName(token.path),
});

/**
 * @typedef {object} Token
 * @property {string} name      CSS variable name without `--`
 * @property {string[]} path
 * @property {string | undefined} type
 * @property {unknown} value    fully resolved value
 * @property {string | null} ref name of the referenced token when the source is an alias
 * @property {'theme' | 'base'} scope theme tokens (colours, shadows) differ per theme
 */

/** @returns {Promise<Token[]>} */
export async function loadTheme(theme) {
  const sd = new StyleDictionary({
    source: [`${SRC}base.json`, `${SRC}${theme}.json`],
    platforms: { css: { transforms: ['athletic/name'] } },
    log: { verbosity: 'silent', warnings: 'disabled' },
  });
  const { allTokens, tokens } = await sd.getPlatformTokens('css');
  return allTokens.map((t) => {
    const original = t.original.$value;
    const ref =
      typeof original === 'string' && usesReferences(original)
        ? getReferences(original, tokens)[0].name
        : null;
    return {
      name: t.name,
      path: t.path,
      type: t.$type,
      value: t.$value,
      original,
      ref,
      scope: t.path[0] === 'color' || t.path[0] === 'shadow' ? 'theme' : 'base',
    };
  });
}

export async function loadAll() {
  const entries = await Promise.all(THEMES.map(async (t) => [t, await loadTheme(t)]));
  return Object.fromEntries(entries);
}
