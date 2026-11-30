#!/usr/bin/env node
// Vérifie que chaque partie de src/ atteint au moins 80 % de couverture (statements,
// lignes, fonctions, branches) à partir de coverage/coverage-summary.json (provider v8).
// Utilisé par `npm run test:coverage`. main.ts (bootstrap) est hors périmètre, voir vite.config.ts.
import { readFileSync } from 'node:fs';

const MIN = 80;
const summary = JSON.parse(readFileSync(new URL('../coverage/coverage-summary.json', import.meta.url), 'utf8'));

const PARTS = [
  ['core', '/src/core/'],
  ['systems', '/src/systems/'],
  ['ui', '/src/ui/'],
  ['utils', '/src/utils/'],
  ['world', '/src/world/'],
  ['racine (audio, updater)', null] // src/*.ts hors sous-dossiers
];

function partOf(file) {
  for (const [name, marker] of PARTS) {
    if (marker === null) {
      const rest = file.split('/src/')[1] ?? '';
      if (!rest.includes('/')) return name;
    } else if (file.includes(marker)) return name;
  }
  return null;
}

const agg = new Map();
for (const [file, entry] of Object.entries(summary)) {
  if (file === 'total') continue;
  const part = partOf(file);
  if (!part) continue;
  if (!agg.has(part)) agg.set(part, { statements: [0, 0], lines: [0, 0], functions: [0, 0], branches: [0, 0] });
  const a = agg.get(part);
  for (const m of ['statements', 'lines', 'functions', 'branches']) {
    a[m][0] += entry[m].total;
    a[m][1] += entry[m].covered;
  }
}

let failed = false;
console.log('\nCouverture par partie (seuil : ' + MIN + ' %)');
console.log('--------------------------------------------------------------');
console.log('Partie                 | Stmts | Lines | Funcs | Branch');
console.log('--------------------------------------------------------------');
for (const [name] of PARTS) {
  const a = agg.get(name);
  if (!a) {
    console.log(name.padEnd(22) + ' | aucun fichier');
    continue;
  }
  const pcts = {};
  for (const m of ['statements', 'lines', 'functions', 'branches']) {
    pcts[m] = a[m][0] === 0 ? 100 : (100 * a[m][1]) / a[m][0];
  }
  console.log(
    name.padEnd(22) + ' | ' +
    pcts.statements.toFixed(1).padStart(5) + ' | ' +
    pcts.lines.toFixed(1).padStart(5) + ' | ' +
    pcts.functions.toFixed(1).padStart(5) + ' | ' +
    pcts.branches.toFixed(1).padStart(5)
  );
  for (const [m, p] of Object.entries(pcts)) {
    if (p < MIN) {
      console.error(`ECHEC: ${name} — ${m} à ${p.toFixed(1)} % (< ${MIN} %)`);
      failed = true;
    }
  }
}
console.log('--------------------------------------------------------------');
if (failed) {
  console.error('Seuils non atteints.');
  process.exit(1);
}
console.log('OK : toutes les parties atteignent ' + MIN + ' %.');
