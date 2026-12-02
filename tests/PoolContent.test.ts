import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import residentsJson from '../public/data/residents.json';
import poolJson from '../public/data/residents_pool.json';
import poolQuestsAJson from '../public/data/pool_quests_a.json';
import poolQuestsBJson from '../public/data/pool_quests_b.json';
import poolQuestsCJson from '../public/data/pool_quests_c.json';
import poolQuestsDJson from '../public/data/pool_quests_d.json';
import poolQuestsEJson from '../public/data/pool_quests_e.json';
import genericQuestsJson from '../public/data/generic_quests.json';
import weatherQuestsJson from '../public/data/weather_quests.json';
import conciergeQuestsJson from '../public/data/concierge_quests.json';
import conciergeQuests2Json from '../public/data/concierge_quests_2.json';
import { questsJson } from './helpers/quests';
import { GameRules } from '../src/core/GameRules';
import type { QuestData, ResidentData } from '../src/core/types';

/**
 * Contrat du contenu "20 résidents possibles" : 8 résidents de base (residents.json,
 * appartements 0-7) + 12 dans le pool d'arrivées (residents_pool.json, apartment -1).
 * Chaque résident a une vie cohérente (lore, métier, ton, horaire, âge, richesse) et des
 * affinités déclarées (qui, via GameRules.baseAffinity + les alliances dynamiques,
 * améliorent ou détériorent les relations). Les résidents du pool ont leurs quêtes
 * personnelles dans pool_quests_a.json / pool_quests_b.json (hors quests/, donc hors building.json).
 */

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sprite = (name: string): boolean => existsSync(resolve(root, 'public/sprites', name + '.png'));

const residents = residentsJson as unknown as ResidentData[];
const pool = poolJson as unknown as ResidentData[];
const poolQuests = [...poolQuestsAJson, ...poolQuestsBJson, ...poolQuestsCJson, ...poolQuestsDJson, ...poolQuestsEJson] as unknown as QuestData[];
const genericQuests = genericQuestsJson as unknown as QuestData[];
const weatherQuests = weatherQuestsJson as unknown as QuestData[];
const conciergeQuests = [...conciergeQuestsJson, ...conciergeQuests2Json] as unknown as QuestData[];
const allResidents = [...residents, ...pool];
const allIds = new Set(allResidents.map((r) => r.id));

const ID_RE = /^[a-z0-9]+([-_][a-z0-9]+)*$/;
const VALID_TONES = ['normal', 'comique', 'absurde'];
const VALID_SCHEDULES = ['day', 'night', 'home'];
const VALID_WEALTH = ['poor', 'mid', 'rich'];
const MARKERS = ['automate', 'chat', 'colis', 'dispute', 'facture', 'fuite', 'telescope'];
const XP_TRACKS = ['bricolage', 'mediation', 'enquete'];
const SPECIALISTS = ['plombier', 'serrurier', 'detective', 'nettoyage', 'electricien'];
const WHENS = ['day', 'night'];
const QUEST_KEYS = new Set([
  'id', 'title', 'description', 'residentId', 'mystery', 'caseId', 'choices',
  'marker', 'involves', 'chain', 'part', 'parts', 'next',
  'urgence', 'ap', 'when', 'cascade', 'xpTrack', 'specialist', 'maintenance', 'areaId',
  'involvesQuery', 'requires', 'category'
]);

describe('20 résidents possibles (8 base + 12 pool)', () => {
  it('8 résidents de base + 12 dans le pool = 20 ids uniques', () => {
    expect(residents.length).toBe(8);
    expect(pool.length).toBe(12);
    expect(allIds.size).toBe(20);
  });

  it('chaque résident a une vie cohérente : lore, ton, horaire, âge, richesse, couleur, id', () => {
    for (const r of allResidents) {
      expect(r.id).toMatch(ID_RE);
      expect(r.lore!.length).toBeGreaterThan(20);
      expect(VALID_TONES).toContain(r.tone);
      expect(VALID_SCHEDULES).toContain(r.schedule);
      expect(typeof r.age).toBe('number');
      expect(r.age!).toBeGreaterThanOrEqual(18);
      expect(VALID_WEALTH).toContain(r.wealth);
      expect(r.color).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(r.name.length).toBeGreaterThan(0);
    }
    // les 12 du pool sont des arrivées possibles : appartement non assigné (-1)
    for (const r of pool) expect(r.apartment).toBe(-1);
  });

  it('affinités : ids valides, entiers dans [-3,3], aucune paire déclarée deux fois avec des valeurs différentes', () => {
    const pairValues = new Map<string, number>();
    for (const r of allResidents) {
      for (const [other, v] of Object.entries(r.affinities ?? {})) {
        expect(allIds.has(other), `${r.id} -> ${other} : id inconnu`).toBe(true);
        expect(other, `${r.id} se déclare lui-même`).not.toBe(r.id);
        expect(Number.isInteger(v), `${r.id} -> ${other}`).toBe(true);
        expect(v).toBeGreaterThanOrEqual(-3);
        expect(v).toBeLessThanOrEqual(3);
        const key = GameRules.pairKey(r.id, other);
        const prev = pairValues.get(key);
        expect(prev === undefined || prev === v, `paire ${key} : ${prev} vs ${v}`).toBe(true);
        pairValues.set(key, v);
      }
    }
    // aucun résident isolé : chacun déclare au moins une affinité ou est référencé
    for (const r of allResidents) {
      const declared = Object.keys(r.affinities ?? {}).length;
      const referenced = allResidents.some((o) => o.id !== r.id && o.affinities?.[r.id] !== undefined);
      expect(declared > 0 || referenced, `${r.id} est isolé`).toBe(true);
    }
    // le graphe contient des liens positifs et négatifs (relations qui montent ou descendent)
    expect([...pairValues.values()].some((v) => v > 0)).toBe(true);
    expect([...pairValues.values()].some((v) => v < 0)).toBe(true);
  });

  it('baseAffinity : retrouve l\u2019affinité déclarée (dans les deux sens) et reste clampé [-3,3]', () => {
    const paul = pool.find((r) => r.id === 'paul')!;
    const leon = residents.find((r) => r.id === 'leon')!;
    const paulIn = { ...paul, apartment: 6 };
    const a = GameRules.baseAffinity(paulIn, leon, 2);
    const b = GameRules.baseAffinity(leon, paulIn, 2);
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(-3);
    expect(a).toBeLessThanOrEqual(3);
    // paul déclare leon: -1 ; profil : même étage (+1), âges proches (+1), même richesse (+1)
    expect(a).toBe(2);
  });

  it('chacun des 20 résidents (8 base + 12 pool) dispose de ses sprites Art Déco (personnage, portrait, intérieur dédié)', () => {
    for (const r of allResidents) {
      expect(sprite('resident_' + r.id), 'resident_' + r.id).toBe(true);
      expect(sprite('portrait_' + r.id), 'portrait_' + r.id).toBe(true);
      expect(sprite('room_' + r.id), 'room_' + r.id).toBe(true);
    }
  });
});

describe('pool_quests_a/b.json : quêtes personnelles des 12 résidents du pool', () => {
  it('ids uniques, sans collision avec quests/part-*.json, schéma strict, sprites marqueurs', () => {
    const baseQuestIds = new Set(questsJson.map((q) => q.id));
    const ids = poolQuests.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of poolQuests) {
      expect(baseQuestIds.has(q.id), `collision avec quests/ : ${q.id}`).toBe(false);
      for (const k of Object.keys(q)) expect(QUEST_KEYS.has(k), `${q.id} : clé inconnue "${k}"`).toBe(true);
      expect(q.id).toMatch(ID_RE);
      expect(pool.some((r) => r.id === q.residentId), `${q.id} : residentId hors pool`).toBe(true);
      expect(q.mystery).toBe(false);
      expect(q.caseId).toBe('');
      expect(q.choices.length, `${q.id} : au moins 3 choix`).toBeGreaterThanOrEqual(3);
      expect([1, 2, 3], `${q.id} urgence`).toContain(q.urgence);
      expect(Number.isInteger(q.ap) && q.ap! >= 1, `${q.id} ap`).toBe(true);
      expect(MARKERS, `${q.id} marker`).toContain(q.marker);
      expect(sprite('marker_' + q.marker), `marker_${q.marker}.png`).toBe(true);
      if (q.xpTrack !== undefined) expect(XP_TRACKS, `${q.id} xpTrack`).toContain(q.xpTrack);
      if (q.when !== undefined) expect(WHENS, `${q.id} when`).toContain(q.when);
      if (q.specialist !== undefined) expect(SPECIALISTS, `${q.id} specialist`).toContain(q.specialist);
      if (q.involves !== undefined) {
        expect(allIds.has(q.involves), `${q.id} involves`).toBe(true);
        expect(q.involves, `${q.id} ne s'implique pas lui-même`).not.toBe(q.residentId);
      }
      for (const c of q.choices) {
        expect(c.label.length).toBeGreaterThan(0);
        expect(c.result.length).toBeGreaterThan(0);
        expect(Number.isInteger(c.money), `${q.id} money`).toBe(true);
        expect(Number.isInteger(c.reputation), `${q.id} reputation`).toBe(true);
      }
    }
  });

  it('Chantier 14 — équité du vivier : ≥ 8 quêtes et 1 arc narratif par résident du pool', () => {
    for (const r of pool) {
      const mine = poolQuests.filter((q) => q.residentId === r.id);
      expect(mine.length, `${r.id} : au moins 8 quêtes`).toBeGreaterThanOrEqual(8);
      expect(mine.some((q) => q.chain), `${r.id} : au moins un arc`).toBe(true);
      expect(mine.some((q) => q.involves || q.involvesQuery), `${r.id} : au moins un involves/involvesQuery`).toBe(true);
    }
  });
});

describe('Chantier 14 — quêtes contextuelles : génériques, météo et immeuble', () => {
  it('generic_quests.json : ≥ 24 quêtes universelles residentId "*" avec requires', () => {
    expect(genericQuests.length).toBeGreaterThanOrEqual(24);
    for (const q of genericQuests) {
      expect(q.residentId, `${q.id}`).toBe('*');
      expect(q.requires, `${q.id} : requires obligatoire`).toBeDefined();
      expect(q.category, `${q.id} : catégorie obligatoire`).toBeDefined();
    }
    expect(genericQuests.filter((q) => q.requires?.occupationKind).length).toBeGreaterThanOrEqual(6);
    expect(genericQuests.filter((q) => q.requires?.schedule).length).toBeGreaterThanOrEqual(6);
    expect(genericQuests.filter((q) => q.requires?.wealth).length).toBeGreaterThanOrEqual(6);
    expect(genericQuests.filter((q) => q.requires?.lifeState).length).toBeGreaterThanOrEqual(4);
  });

  it('weather_quests.json : ≥ 10 quêtes pluie et ≥ 8 quêtes phase, immeuble/communs', () => {
    const rain = weatherQuests.filter((q) => q.requires?.raining === true);
    const phase = weatherQuests.filter((q) => q.requires?.phase !== undefined);
    expect(rain.length).toBeGreaterThanOrEqual(10);
    expect(phase.length).toBeGreaterThanOrEqual(8);
    expect(rain.some((q) => q.requires?.floorPosition === 'top')).toBe(true);
    for (const q of weatherQuests) expect(q.areaId, `${q.id} : zone de communs`).toBeDefined();
  });

  it('concierge_quests : ≥ 24 quêtes immeuble, dont ≥ 6 crises minLevel 3', () => {
    expect(conciergeQuests.length).toBeGreaterThanOrEqual(24);
    expect(conciergeQuests.filter((q) => (q.requires?.minLevel ?? 0) >= 3).length).toBeGreaterThanOrEqual(6);
  });

  it('rééquilibrage spécialistes : ≥ 6 serrurier / detective / nettoyage / electricien dans les nouveaux lots', () => {
    const all = [...poolQuests, ...genericQuests, ...weatherQuests, ...conciergeQuests];
    for (const kind of ['serrurier', 'detective', 'nettoyage', 'electricien'] as const) {
      expect(all.filter((q) => q.specialist === kind).length, kind).toBeGreaterThanOrEqual(6);
    }
  });
});
