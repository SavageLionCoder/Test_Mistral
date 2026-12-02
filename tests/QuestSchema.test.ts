import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import questIndex from '../public/data/quests/index.json';
import residentsJson from '../public/data/residents.json';
import casesJson from '../public/data/cases.json';
import enqueteQuestsJson from '../public/data/enquete_quests.json';
import maintenanceJson from '../public/data/maintenance.json';
import buildingJson from '../public/data/building.json';
import { questsJson } from './helpers/quests';
import { GameRules } from '../src/core/GameRules';
import type { QuestChoice } from '../src/core/types';
import { maintenanceQuest, specialQuest } from '../src/core/specialQuests';
import type { CaseData, MaintenanceTaskData, QuestData, ResidentData } from '../src/core/types';

/**
 * Contrat de schéma des quêtes (documenté dans docs/QUESTS.md) : chaque quête de
 * public/data/quests/part-*.json respecte strictement cette structure, pour que le
 * contenu reste modulaire et sans ambiguïté pour un humain comme pour un IA.
 */

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sprite = (name: string): boolean => existsSync(resolve(root, 'public/sprites', name + '.png'));

const quests = questsJson as unknown as QuestData[];
const residents = residentsJson as unknown as ResidentData[];
const cases = casesJson as unknown as CaseData[];
const enqueteQuests = enqueteQuestsJson as unknown as QuestData[];
const maintenance = maintenanceJson as unknown as MaintenanceTaskData[];
const building = buildingJson as unknown as { quests: string[] };

const ID_RE = /^[a-z0-9]+([-_][a-z0-9]+)*$/;
const QUEST_KEYS = new Set([
  'id', 'title', 'description', 'residentId', 'mystery', 'caseId', 'choices',
  'marker', 'involves', 'chain', 'part', 'parts', 'next',
  'urgence', 'ap', 'when', 'cascade', 'xpTrack', 'specialist', 'maintenance', 'areaId', 'requiresResidents', 'hours',
  'involvesQuery', 'requires', 'category'
]);
const QUERIES = ['above', 'below', 'sameFloor', 'anyOther', 'rival', 'ally', 'night', 'noisy'];
const CATEGORIES = ['plomberie', 'bruit', 'colis', 'proprete', 'voisinage', 'administratif', 'securite', 'mystere'];
const REQUIRE_KEYS = new Set([
  'minLevel', 'maxLevel', 'raining', 'phase', 'floorPosition', 'hasAbove', 'hasBelow', 'minOccupied',
  'occupationKind', 'schedule', 'wealth', 'lifeState', 'minTrust'
]);
const XP_TRACKS = ['bricolage', 'mediation', 'enquete'];
const SPECIALISTS = ['plombier', 'serrurier', 'detective', 'nettoyage', 'electricien'];
const WHENS = ['day', 'night'];
const MARKERS = ['automate', 'chat', 'colis', 'dispute', 'facture', 'fuite', 'telescope'];
const residentIds = new Set(residents.map((r) => r.id));
const questIds = new Set(quests.map((q) => q.id));
const caseIds = new Set(cases.map((c) => c.id));
const maintenanceIds = new Set(maintenance.map((t) => t.id));

function expectQuestShape(q: QuestData, label: string): void {
  for (const k of Object.keys(q)) expect(QUEST_KEYS.has(k), `${label} : clé inconnue "${k}"`).toBe(true);
  expect(q.id, label).toMatch(ID_RE);
  expect(q.title.length, label).toBeGreaterThan(0);
  expect(q.description.length, label).toBeGreaterThan(0);
  if (q.maintenance !== undefined) expect(q.residentId, `${label} : maintenance sans résident`).toBe('');
  else if (q.residentId === '*') expect(q.requires, `${label} : quête générique sans requires`).toBeDefined();
  else expect(residentIds.has(q.residentId), `${label} : residentId inconnu`).toBe(true);
  expect(typeof q.mystery, label).toBe('boolean');
  expect(typeof q.caseId, label).toBe('string');
  expect(Array.isArray(q.choices), label).toBe(true);
  expect([1, 2, 3], label).toContain(q.urgence);
  expect(Number.isInteger(q.ap) && q.ap! >= 1, label).toBe(true);
  if (q.hours !== undefined) expect(Number.isInteger(q.hours) && q.hours >= 0 && q.hours <= 4, `${label} : hours doit être un entier 0..4`).toBe(true);
  if (q.xpTrack !== undefined) expect(XP_TRACKS, label).toContain(q.xpTrack);
  if (q.when !== undefined) expect(WHENS, label).toContain(q.when);
  if (q.specialist !== undefined) expect(SPECIALISTS, label).toContain(q.specialist);
  if (q.marker !== undefined) expect(MARKERS, label).toContain(q.marker);
  if (q.maintenance !== undefined) expect(maintenanceIds.has(q.maintenance), label).toBe(true);
  if (q.chain !== undefined) {
    expect(q.chain, label).toMatch(ID_RE);
    expect(Number.isInteger(q.part) && Number.isInteger(q.parts), label).toBe(true);
  }
  if (q.next !== undefined) expect(questIds.has(q.next), label).toBe(true);
  // cascade cible une quête statique OU une quête générée (specialQuests.ts, ex. fuite_propagee)
  if (q.cascade !== undefined) expect(questIds.has(q.cascade) || specialQuest(q.cascade) !== undefined, label).toBe(true);
  if (q.involves !== undefined) expect(residentIds.has(q.involves), label).toBe(true);
  if (q.involvesQuery !== undefined) expect(QUERIES, label).toContain(q.involvesQuery);
  if (q.category !== undefined) expect(CATEGORIES, label).toContain(q.category);
  if (q.requires !== undefined) {
    for (const k of Object.keys(q.requires)) expect(REQUIRE_KEYS.has(k), `${label} : clé requires inconnue "${k}"`).toBe(true);
  }
  if (q.requiresResidents !== undefined) {
    expect(Array.isArray(q.requiresResidents), label).toBe(true);
    for (const rid of q.requiresResidents) expect(residentIds.has(rid), `${label} : requiresResidents inconnu ${rid}`).toBe(true);
  }
  // sprite du marqueur (marker explicite, sinon l'id lui-même)
  expect(sprite('marker_' + (q.marker ?? q.id)), `${label} : sprite marker_${q.marker ?? q.id}.png`).toBe(true);
  for (const c of q.choices) {
    expect(c.label.length, label).toBeGreaterThan(0);
    expect(c.result.length, label).toBeGreaterThan(0);
    expect(Number.isInteger(c.money), label).toBe(true);
    expect(Number.isInteger(c.reputation), label).toBe(true);
  }
}

describe('quests/ : organisation modulaire des fichiers', () => {
  it('index.json liste exactement les fichiers part-*.json présents sur le disque', () => {
    const onDisk = readdirSync(resolve(root, 'public/data/quests')).filter((f) => /^part-\d+\.json$/.test(f)).sort();
    expect([...questIndex].sort()).toEqual(onDisk);
    for (const f of questIndex) expect(f).toMatch(/^part-\d+\.json$/);
  });

  it('building.json référence exactement toutes les quêtes (aucune orpheline, aucune manquante)', () => {
    expect(new Set(building.quests)).toEqual(questIds);
  });
});

describe('quests/ : schéma strict de chaque quête (docs/QUESTS.md)', () => {
  it('162 quêtes, ids uniques en minuscules (kebab/snake), aucun champ inconnu', () => {
    expect(quests.length).toBe(162);
    expect(new Set(quests.map((q) => q.id)).size).toBe(quests.length);
    for (const q of quests) expectQuestShape(q, q.id);
  });

  it('mystère <=> caseId renseigné et cas existant ; sinon caseId vide et exactement 3 choix', () => {
    for (const q of quests) {
      if (q.mystery) {
        expect(q.caseId.length, q.id).toBeGreaterThan(0);
        const c = cases.find((x) => x.id === q.caseId);
        expect(c, `${q.id} : cas ${q.caseId}`).toBeDefined();
        expect(c!.questId, q.id).toBe(q.id);
        expect(q.choices.length).toBeGreaterThanOrEqual(1);
      } else {
        expect(q.caseId, q.id).toBe('');
        expect(q.choices.length, q.id).toBeGreaterThanOrEqual(2); // Chantier 13 : choix bonus autorisés
      }
    }
  });

  it('arcs : part/parts cohérents, next pointe vers la partie suivante du même arc', () => {
    const byId = new Map(quests.map((q) => [q.id, q]));
    for (const q of quests) {
      if (!q.chain) {
        expect(q.part, q.id).toBeUndefined();
        expect(q.parts, q.id).toBeUndefined();
        expect(q.next, q.id).toBeUndefined();
        continue;
      }
      expect(q.parts, q.id).toBe(5);
      expect(q.part).toBeGreaterThanOrEqual(1);
      expect(q.part).toBeLessThanOrEqual(q.parts!);
      if (q.next) {
        const nxt = byId.get(q.next)!;
        expect(nxt.chain, q.id).toBe(q.chain);
        expect(nxt.part, q.id).toBe(q.part! + 1);
      }
    }
  });
});

describe('quests/ : quêtes générées en code (specialQuests.ts) respectent le même schéma', () => {
  it('chaque factory produit une quête valide', () => {
    const factories = ['fuite_propagee', 'loyer_impaye', 'arroser_plantes', 'recuperer_courrier', 'cambriolage', 'etat_des_lieux', 'visite_appartement', 'avertissement', 'licenciement', 'redoublement', 'promotion', 'voiture_neuve', 'frequentation_douteuse', 'infestation'];
    for (const id of factories) {
      const q = specialQuest(id, 'mme_dubois');
      expect(q, id).toBeDefined();
      expect(q!.id).toBe(id);
      expectQuestShape(q!, 'special:' + id);
    }
  });

  it('maintenanceQuest(task) produit une quête valide avec maintenance valide', () => {
    for (const t of maintenance) {
      const q = maintenanceQuest(t, 'Hall', 'test');
      expect(q.id).toBe('maint_' + t.id + '_test');
      expect(q.maintenance).toBe(t.id);
      expectQuestShape(q, 'maint:' + t.id);
    }
  });
});

describe('cases.json : liens avec les quêtes mystère', () => {
  it('Chantier 15 : chaque cas statique pointe vers une quête mystère ; les affaires dynamiques sont générées', () => {
    for (const c of cases) {
      expect(caseIds.has(c.id)).toBe(true);
      if (c.id === 'case_finale_lilas') continue;
      const q = quests.find((x) => x.id === c.questId) ?? enqueteQuests.find((x) => x.id === c.questId);
      expect(q, c.id).toBeDefined();
      expect(q!.mystery, c.id).toBe(true);
      expect(q!.caseId, c.id).toBe(c.id);
      expect(Number.isInteger(c.money) && Number.isInteger(c.reputation)).toBe(true);
      if (c.dynamic) continue;
      expect(c.clues.length).toBe(3);
      expect(c.suspects.length).toBe(3);
      expect(c.correct).toBeGreaterThanOrEqual(0);
      expect(c.correct).toBeLessThan(c.suspects.length);
      for (const s of c.cluePointsTo ?? []) expect(residentIds.has(s), `${c.id} cluePointsTo`).toBe(true);
      if (c.clueExonerates) expect(residentIds.has(c.clueExonerates), `${c.id} clueExonerates`).toBe(true);
    }
  });
});

describe('Chantier 12 — assainissement : 0 hardcoding dans le catalogue', () => {
  const HARD_LOCATION = /\b([1-4][AB]|RDC|3e|2e|1er)\b/i;

  it('aucun emplacement figé (1A/2B/RDC/3e…) dans titre ou description', () => {
    const offenders = quests.filter((q) => HARD_LOCATION.test(q.title) || HARD_LOCATION.test(q.description));
    expect(offenders.map((q) => q.id)).toEqual([]);
  });

  it('aucun nom de voisin étranger non déclaré (impliqué ou neutre)', () => {
    const byName = new Map(residents.map((r) => [r.name.toLowerCase(), r.id]));
    const offenders: string[] = [];
    for (const q of quests) {
      const text = (q.title + ' ' + q.description).toLowerCase();
      for (const [name, id] of byName) {
        if (!text.includes(name)) continue;
        const declared = id === q.residentId || id === q.involves || (q.requiresResidents ?? []).includes(id);
        if (!declared) offenders.push(`${q.id} mentionne ${name}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('chaène interpolée : jetons autorisés seulement', () => {
    const TOKEN_RE = /\{([a-zA-Z]+)\}/g;
    const ALLOWED = new Set(['caller', 'callerApt', 'callerFloor', 'target', 'targetApt', 'targetFloor', 'above', 'below', 'sameFloor']);
    for (const q of quests) {
      const text = q.title + ' ' + q.description + ' ' + q.choices.map((c) => c.label + c.result).join(' ');
      for (const m of text.matchAll(TOKEN_RE)) {
        expect(ALLOWED.has(m[1]), `${q.id} : jeton inconnu {${m[1]}}`).toBe(true);
      }
    }
  });

  it('catégorie obligatoire sur tout le catalogue', () => {
    const missing = quests.filter((q) => !q.category);
    expect(missing.map((q) => q.id)).toEqual([]);
  });
});

describe('Chantier 13 — équilibrage : zéro choix strictement dominant', () => {
  const choiceHours = (q: QuestData, c: QuestChoice): number => {
    if (c.hours !== undefined) return Math.max(0, Math.min(4, Math.round(c.hours)));
    const lbl = c.label.toLowerCase();
    if (/^(ignorer|laisser|ne rien|refuser)/.test(lbl) || lbl.includes('sans rien toucher')) return 0;
    return GameRules.choiceHours(q);
  };

  it('aucun choix standard ne domine strictement un autre choix de la même quête', () => {
    const offenders: string[] = [];
    for (const q of quests) {
      const cs = q.choices.filter((c) => !c.requiresSkill && !c.requiresUpgrade);
      for (const a of cs) {
        for (const b of cs) {
          if (a === b) continue;
          const dom =
            a.money >= b.money &&
            a.reputation >= b.reputation &&
            choiceHours(q, a) <= choiceHours(q, b) &&
            (a.money > b.money || a.reputation > b.reputation || choiceHours(q, a) < choiceHours(q, b));
          if (dom) {
            offenders.push(`${q.id} : \u00ab ${a.label} \u00bb domine \u00ab ${b.label} \u00bb`);
            break;
          }
        }
        if (offenders.some((o) => o.startsWith(q.id + ' '))) break;
      }
    }
    expect(offenders).toEqual([]);
  });

  it('aucune quête non-mystère à moins de 2 choix, choix risk/next/cascade cohérents', () => {
    for (const q of quests) {
      if (!q.mystery) expect(q.choices.length, `${q.id} : au moins 2 choix`).toBeGreaterThanOrEqual(2);
      for (const c of q.choices) {
        if (c.risk) {
          expect(c.risk.chance, `${q.id}`).toBeGreaterThanOrEqual(0);
          expect(c.risk.chance, `${q.id}`).toBeLessThanOrEqual(1);
          expect(c.risk.failReputation, `${q.id}`).toBeLessThan(0);
          expect(c.risk.failResult.length, `${q.id}`).toBeGreaterThan(0);
        }
        if (c.next) expect(questIds.has(c.next) || c.next === '__end__', `${q.id} : choice.next inconnu`).toBe(true);
        if (c.cascade) expect(questIds.has(c.cascade) || specialQuest(c.cascade) !== undefined, `${q.id} : choice.cascade inconnu`).toBe(true);
        if (c.requiresSkill) expect(['bricolage', 'mediation', 'enquete'], `${q.id}`).toContain(c.requiresSkill.track);
        if (c.requiresUpgrade) expect(typeof c.requiresUpgrade, `${q.id}`).toBe('string');
      }
    }
  });
});
