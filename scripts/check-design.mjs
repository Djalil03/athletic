// pnpm check:design — the web app may only use colours from @athletic/tokens.
// Fails on hex colours, rgb()/rgba()/hsl()/hsla() and arbitrary Tailwind colour values
// (bg-[#…], text-[rgb…], shadow-[…rgba…]) in apps/web/src, generated code excluded.
// A line may opt out with a `design-exception: <reason>` comment on it or the line above.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'apps/web/src');
const SKIP = [join(SRC, 'shared/api/generated')];
const EXTENSIONS = /\.(tsx?|css)$/;

const RULES = [
  { name: 'hex colour', re: /(^|[^\w&])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i },
  // Not \b: in `shadow-[0_8px_rgba(…)]` the colour follows an underscore.
  { name: 'rgb/hsl colour', re: /(?:^|[^a-z])(?:rgba?|hsla?)\s*\(/i },
  { name: 'arbitrary Tailwind colour', re: /-\[(?:#|rgba?\(|hsla?\(|color:)/i },
  // The pre-006 palette (gym floor and plates), removed with the move to @athletic/tokens.
  {
    name: 'old token',
    re: /(?:^|[\s"'`:!-])(?:floor|chalk|dust|mat|mat-raised|rail|plate-(?:blue|yellow|red|green)|ready-orange)\b(?![-\w])|--color-(?:floor|chalk|dust|mat|rail|plate|ready-orange)/,
  },
];

function* files(dir) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (SKIP.some((s) => path.startsWith(s))) continue;
    if (statSync(path).isDirectory()) yield* files(path);
    else if (EXTENSIONS.test(entry)) yield path;
  }
}

const problems = [];
for (const file of files(SRC)) {
  const lines = readFileSync(file, 'utf8').split('\n');
  lines.forEach((line, i) => {
    if (line.includes('design-exception:') || lines[i - 1]?.includes('design-exception:')) return;
    for (const rule of RULES) {
      if (rule.re.test(line))
        problems.push(`${relative(ROOT, file)}:${String(i + 1)}  ${rule.name}: ${line.trim()}`);
    }
  });
}

if (problems.length) {
  console.error(`check:design — ${String(problems.length)} hand-written colour(s):\n`);
  console.error(problems.join('\n'));
  console.error(
    '\nUse token utilities (bg-surface, text-ink-muted, …) or mark `design-exception: why`.',
  );
  process.exit(1);
}
console.log('check:design — no hand-written colours in apps/web/src');
