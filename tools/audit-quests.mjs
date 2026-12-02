#!/usr/bin/env node
/**
 * Chantier 12 — audit du catalogue de quêtes.
 * Usage :
 *   node tools/audit-quests.mjs [chemin/vers/log.json]
 *
 * Affiche : choix dominants par quête, mentions d'étages/noms en dur,
 * répartition xpTrack / specialist / urgence / category, et (si un log de
 * partie JSON est fourni) les choix pris à > 90 %.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const questsDir = resolve(root, 'public/data/quests');
const residents = JSON.parse(readFileSync(resolve(root, 'public/data/residents.json'), 'utf-8'));
const quests = [];
for (const f of readdirSync(questsDir).sort()) {
  if (!/^part-\d+\.json$/.test(f)) continue;
  quests.push(...JSON.parse(readFileSync(resolve(questsDir, f), 'utf-8')));
}

const HARD = /\b([1-4][AB]|RDC|3e|2e|1er)\b/i;
const hard = quests.filter((q) => HARD.test(q.title) || HARD.test(q.description));
console.log('== Emplacements en dur (' + hard.length + ') ==');
for (const q of hard) console.log('  ' + q.id + ' : ' + q.title);

const byName = new Map(residents.map((r) => [r.name.toLowerCase(), r.id]));
const foreign = [];
for (const q of quests) {
  const text = (q.title + ' ' + q.description).toLowerCase();
  for (const [name, id] of byName) {
    if (!text.includes(name)) continue;
    const declared = id === q.residentId || id === q.involves || (q.requiresResidents ?? []).includes(id);
    if (!declared) foreign.push(q.id + ' -> ' + name);
  }
}
console.log('== Noms de voisins non déclarés (' + foreign.length + ') ==');
for (const f of foreign) console.log('  ' + f);

const tally = (key) => {
  const counts = {};
  for (const q of quests) {
    const v = q[key] ?? '(aucun)';
    counts[v] = (counts[v] ?? 0) + 1;
  }
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
};
for (const key of ['xpTrack', 'specialist', 'urgence', 'category']) {
  console.log('== Répartition ' + key + ' ==');
  for (const [v, n] of tally(key)) console.log('  ' + v + ' : ' + n);
}

const dominant = [];
for (const q of quests) {
  if (q.choices.length < 2) continue;
  const best = q.choices.reduce((a, c) => (c.reputation > a.reputation ? c : a), q.choices[0]);
  if (best.reputation > 0) dominant.push(q.id + ' -> "' + best.label + '"');
}
console.log('== Choix dominants (meilleure réputation) : ' + dominant.length + ' quêtes ==');

const logPath = process.argv[2];
if (logPath) {
  try {
    const log = JSON.parse(readFileSync(resolve(process.cwd(), logPath), 'utf-8'));
    const counts = {};
    for (const e of log.events ?? log ?? []) {
      if (e.type !== 'choice_made') continue;
      const k = e.detail?.questId + ' :: ' + e.detail?.choice;
      counts[k] = (counts[k] ?? 0) + 1;
    }
    console.log('== Choix pris à > 90 % (log) ==');
    for (const [k, n] of Object.entries(counts)) console.log('  ' + k + ' (' + n + ')');
  } catch (e) {
    console.error('Log illisible : ' + e.message);
  }
}
console.log('Audit terminé : ' + quests.length + ' quêtes.');
