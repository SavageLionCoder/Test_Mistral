import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Règle 1 de docs/CODING_RULES.md : tout fichier source (.ts, .css, .md, JSON de
 * public/data/) fait au plus 700 lignes. Binaires et sorties générées exclus.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const MAX = 700;
const EXT = new Set(['.ts', '.css', '.md', '.json', '.html', '.yml']);
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'sprites', 'releases', 'apk', 'android']);

function collect(dir: string): string[] {
  const out: string[] = [];
  for (const f of readdirSync(dir)) {
    if (SKIP_DIRS.has(f)) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...collect(p));
    else if (EXT.has(p.slice(p.lastIndexOf('.')))) out.push(p);
  }
  return out;
}

const files = [...collect(join(root, 'src')), ...collect(join(root, 'tests')), ...collect(join(root, 'docs')),
  ...collect(join(root, 'public', 'data')), join(root, 'index.html'), join(root, '.github', 'workflows', 'web.yml'),
  join(root, 'README.md'), join(root, 'package.json'), join(root, 'tsconfig.json'), join(root, 'vite.config.ts'), join(root, 'capacitor.config.ts')];

describe('Règle 1 — max 700 lignes par fichier source', () => {
  it('aucun fichier .ts/.css/.md/.json/.html/.yml ne dépasse 700 lignes', () => {
    const tooBig = files
      .map((f) => ({ f: f.slice(root.length + 1), n: readFileSync(f, 'utf8').split('\n').length - 1 }))
      .filter((x) => x.n > MAX);
    expect(tooBig).toEqual([]);
  });
});
