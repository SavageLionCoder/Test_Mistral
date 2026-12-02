import { describe, it, expect } from 'vitest';
import residentsJson from '../public/data/residents.json';
import { questsJson } from './helpers/quests';
import casesJson from '../public/data/cases.json';
import buildingJson from '../public/data/building.json';
import { GameRules } from '../src/core/GameRules';
import type { BuildingData, CaseData, QuestData, ResidentData } from '../src/core/types';

const residents = residentsJson as unknown as ResidentData[];
const quests = questsJson as unknown as QuestData[];
const cases = casesJson as unknown as CaseData[];
const building = buildingJson as unknown as BuildingData;

const VALID_MARKERS = ['automate', 'chat', 'colis', 'dispute', 'facture', 'fuite', 'telescope'];
const VALID_TONES = ['normal', 'comique', 'absurde'];

function neighborIds(apartment: number): string[] {
  const cols = building.columns;
  const col = apartment % cols;
  const floor = Math.floor(apartment / cols);
  const out: string[] = [];
  for (const r of residents) {
    const c2 = r.apartment % cols;
    const f2 = Math.floor(r.apartment / cols);
    if ((f2 === floor && c2 !== col) || (c2 === col && f2 === floor + 1)) out.push(r.id);
  }
  return out;
}

describe('residents.json : lore et tons', () => {
  it('les 8 residents ont un lore et un ton valide', () => {
    expect(residents.length).toBe(8);
    for (const r of residents) {
      expect(typeof r.lore).toBe('string');
      expect(r.lore!.length).toBeGreaterThan(20);
      expect(VALID_TONES).toContain(r.tone);
    }
    const tones = residents.map((r) => r.tone);
    expect(new Set(tones).size).toBe(3);
  });
});

describe('quests/ : structure generale', () => {
  it('ids uniques, residentId valide, marqueur existant', () => {
    const ids = quests.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of quests) {
      expect(residents.some((r) => r.id === q.residentId)).toBe(true);
      expect(VALID_MARKERS).toContain(q.marker ?? q.id);
      if (q.mystery) {
        expect(cases.some((c) => c.id === q.caseId && c.questId === q.id)).toBe(true);
      } else {
        expect(q.choices.length).toBeGreaterThanOrEqual(3); // Chantier 13 : choix bonus autorisés
        for (const c of q.choices) {
          expect(c.label.length).toBeGreaterThan(0);
          expect(c.result.length).toBeGreaterThan(0);
          expect(Number.isFinite(c.money)).toBe(true);
          expect(Number.isFinite(c.reputation)).toBe(true);
        }
      }
    }
  });

  it('building.json reference toutes les quetes', () => {
    expect(new Set(building.quests)).toEqual(new Set(quests.map((q) => q.id)));
  });
});

describe('quests/ : 10 quetes voisin + arcs de 5 parties par personnage', () => {
  it('10 quetes "voisin" (involves = palier ou dessus) et des arcs de 5 parties', () => {
    for (const r of residents) {
      const mine = quests.filter((q) => q.residentId === r.id);
      const voisin = mine.filter((q) => q.involves);
      const arcs = mine.filter((q) => q.chain);
      expect(voisin.length, `${r.id} voisins`).toBeGreaterThanOrEqual(10); // Chantier 12 : ciblage dynamique, +involves autorisés
      expect(arcs.length, `${r.id} arcs`).toBeGreaterThan(0);
      expect(arcs.length % 5, `${r.id} arcs`).toBe(0);
      for (const q of voisin) {
        expect(neighborIds(r.apartment), `${q.id} implique un vrai voisin`).toContain(q.involves);
      }
    }
  });

  it('chaque arc fait 5 parties chainees (next -> partie suivante), seule la partie 1 est dans le pool', () => {
    const byId = new Map(quests.map((q) => [q.id, q]));
    const chains = new Map<string, QuestData[]>();
    for (const q of quests) {
      if (q.chain) {
        const arr = chains.get(q.chain) ?? [];
        arr.push(q);
        chains.set(q.chain, arr);
      }
    }
    for (const r of residents) {
      const myChains = [...chains.values()].filter((arr) => arr[0].residentId === r.id);
      expect(myChains.length, `${r.id} arcs`).toBeGreaterThanOrEqual(1);
      for (const arr of myChains) {
        expect(arr.length).toBe(5);
        const sorted = [...arr].sort((a, b) => (a.part ?? 0) - (b.part ?? 0));
        sorted.forEach((q, i) => {
          expect(q.part).toBe(i + 1);
          expect(q.parts).toBe(5);
          if (i < 4) {
            expect(q.next).toBe(sorted[i + 1].id);
            expect(byId.get(q.next!)?.chain).toBe(q.chain);
          } else {
            expect(q.next).toBeUndefined();
          }
        });
      }
    }
    const pool = GameRules.poolQuests(quests);
    for (const q of quests) {
      if (q.chain) expect(pool.some((p) => p.id === q.id)).toBe(q.part === 1);
    }
  });
});
