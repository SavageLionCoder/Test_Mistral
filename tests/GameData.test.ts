import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import residentsJson from '../public/data/residents.json';
import { questsJson } from './helpers/quests';
import casesJson from '../public/data/cases.json';
import enqueteQuestsJson from '../public/data/enquete_quests.json';
import councilJson from '../public/data/council.json';
import buildingJson from '../public/data/building.json';
import maintenanceJson from '../public/data/maintenance.json';
import type { BuildingData, CaseData, CouncilProposalData, MaintenanceTaskData, QuestData, ResidentData, WorkElement } from '../src/core/types';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const sprite = (name: string): boolean => existsSync(resolve(root, 'public/sprites', name + '.png'));

const residents = residentsJson as unknown as ResidentData[];
const quests = questsJson as unknown as QuestData[];
const cases = casesJson as unknown as CaseData[];
const enqueteQuests = enqueteQuestsJson as unknown as QuestData[];
const council = councilJson as unknown as CouncilProposalData[];
const building = buildingJson as unknown as BuildingData;
const maintenance = maintenanceJson as unknown as MaintenanceTaskData[];

describe('building.json (immeuble 2 colonnes x 4 niveaux)', () => {
  it('8 appartements, et résidents/cas référencés cohérents', () => {
    expect(building.columns).toBe(2);
    expect(building.floors).toBe(4);
    expect(building.columns * building.floors).toBe(8);
    expect(new Set(building.residents)).toEqual(new Set(residents.map((r) => r.id)));
    expect(new Set(building.cases)).toEqual(new Set(cases.map((c) => c.id)));
  });
});

describe('residents.json (8 voisins)', () => {
  it('appartements uniques dans la grille, couleur hex, sprites resident/portrait présents', () => {
    expect(residents.length).toBe(8);
    const apts = residents.map((r) => r.apartment);
    expect(new Set(apts).size).toBe(8);
    for (const r of residents) {
      expect(r.apartment).toBeGreaterThanOrEqual(0);
      expect(r.apartment).toBeLessThan(building.columns * building.floors);
      expect(r.color).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(r.name.length).toBeGreaterThan(0);
      expect(sprite('resident_' + r.id), 'resident_' + r.id).toBe(true);
      expect(sprite('portrait_' + r.id), 'portrait_' + r.id).toBe(true);
    }
  });
});

describe('cases.json (Chantier 15 : enquêtes dynamiques)', () => {
  it('10 affaires + finale : affaires statiques complètes, dynamiques générées, récompenses numériques', () => {
    expect(cases.length).toBe(11);
    for (const c of cases) {
      if (!c.dynamic) {
      expect(c.clues.length).toBe(3);
      expect(c.suspects.length).toBe(3);
      expect(Number.isInteger(c.correct)).toBe(true);
      expect(c.correct).toBeGreaterThanOrEqual(0);
      expect(c.correct).toBeLessThan(c.suspects.length);
      expect(c.briefing.length).toBeGreaterThan(0);
      expect(c.success.length).toBeGreaterThan(0);
      expect(c.fail.length).toBeGreaterThan(0);
      expect(Number.isFinite(c.money)).toBe(true);
      expect(Number.isFinite(c.reputation)).toBe(true);
      }
      expect(c.briefing.length).toBeGreaterThan(0);
      expect(c.success.length).toBeGreaterThan(0);
      expect(c.fail.length).toBeGreaterThan(0);
      expect(Number.isFinite(c.money)).toBe(true);
      expect(Number.isFinite(c.reputation)).toBe(true);
      if (c.id === 'case_finale_lilas') continue;
      const q = quests.find((x) => x.id === c.questId) ?? enqueteQuests.find((x) => x.id === c.questId);
      expect(q, c.questId).toBeDefined();
      expect(q!.mystery).toBe(true);
      expect(q!.caseId).toBe(c.id);
    }
  });
});

describe('council.json (18 propositions : 4 règles + 12 travaux en 3 niveaux + 2 améliorations propreté)', () => {
  it('4 règles + 12 travaux (4 éléments x niveaux 1..3) + 2 améliorations, ids uniques, champs valides, règle apaisante et revenu présents', () => {
    expect(council.length).toBe(18);
    expect(council.filter((p) => p.kind === 'improvement').length).toBe(14);
    expect(council.filter((p) => p.kind === 'rule').length).toBe(4);
    const works = council.filter((p) => p.work);
    expect(works.length).toBe(12);
    expect(works.every((p) => p.kind === 'improvement')).toBe(true);
    const elements: WorkElement[] = ['escalier', 'lumieres', 'toit', 'isolation'];
    for (const el of elements) {
      const levels = works.filter((p) => p.work!.element === el).map((p) => p.work!.level).sort((a, b) => a - b);
      expect(levels, el).toEqual([1, 2, 3]);
    }
    const ids = council.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const p of council) {
      expect(p.title.length).toBeGreaterThan(0);
      expect(p.description.length).toBeGreaterThan(0);
      expect(p.cost).toBeGreaterThanOrEqual(0);
      expect(Number.isFinite(p.reputation)).toBe(true);
      expect(Number.isFinite(p.moneyPerDay)).toBe(true);
      expect(p.accepted.length).toBeGreaterThan(0);
      expect(p.rejected.length).toBeGreaterThan(0);
    }
    expect(council.some((p) => p.calm)).toBe(true);
    expect(council.some((p) => p.moneyPerDay > 0)).toBe(true);
    // au moins une amélioration qui restaure la propreté de l'immeuble chaque jour
    expect(council.some((p) => (p.cleanPerDay ?? 0) > 0)).toBe(true);
    for (const p of council) {
      if (p.cleanPerDay !== undefined) expect(Number.isFinite(p.cleanPerDay)).toBe(true);
    }
    // coûts strictement croissants par niveau dans chaque élément
    for (const el of elements) {
      const byLevel = works.filter((p) => p.work!.element === el).sort((a, b) => a.work!.level - b.work!.level);
      expect(byLevel[1].cost).toBeGreaterThan(byLevel[0].cost);
      expect(byLevel[2].cost).toBeGreaterThan(byLevel[1].cost);
    }
  });

  it('chaque travail visuel a un sprite d’asset présent ; isolation sans asset (pas d’impact visuel)', () => {
    for (const p of council) {
      if (!p.work) continue;
      if (p.work.element === 'isolation') {
        expect(p.work.asset, p.id).toBeUndefined();
      } else {
        expect(p.work.asset, p.id).toBeTruthy();
        expect(sprite(p.work.asset!), p.work.asset).toBe(true);
      }
    }
  });
});

describe('maintenance.json (tâches d’entretien du concierge)', () => {
  it('ids uniques, zones cibles valides, coûts cohérents, chaque zone couverte + 1 tâche globale', () => {
    expect(maintenance.length).toBeGreaterThanOrEqual(6);
    const ids = maintenance.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    const areaIds = new Set((building.commonAreas ?? []).map((a) => a.id));
    for (const t of maintenance) {
      expect(t.icon.length).toBeGreaterThan(0);
      expect(t.name.length).toBeGreaterThan(0);
      expect(t.description.length).toBeGreaterThan(0);
      if (t.allAreas) expect(t.areaId).toBe('*');
      else expect(areaIds.has(t.areaId), t.areaId).toBe(true);
      expect(t.ap).toBeGreaterThanOrEqual(1);
      expect(t.money).toBeGreaterThanOrEqual(0);
      expect(t.restore).toBeGreaterThan(0);
      expect(t.xp).toBeGreaterThanOrEqual(1);
    }
    expect(maintenance.some((t) => t.allAreas)).toBe(true);
    for (const a of building.commonAreas ?? []) {
      expect(maintenance.some((t) => !t.allAreas && t.areaId === a.id), a.id).toBe(true);
    }
  });
});

describe('quests/ (162 quêtes, 10 parties) et sprites', () => {
  it('162 quêtes dont 2 mystères avec un choix « Enquêter »', () => {
    expect(quests.length).toBe(162);
    const mysteries = quests.filter((q) => q.mystery);
    expect(mysteries.length).toBe(2);
    for (const q of mysteries) {
      expect(q.choices.some((c) => c.label.toLowerCase().includes('enquêter'))).toBe(true);
    }
  });

  it('champ specialist valide : quêtes à marker fuite -> plombier, mystères -> detective', () => {
    const kinds = ['plombier', 'serrurier', 'detective'];
    for (const q of quests) {
      if (q.specialist) expect(kinds, q.id).toContain(q.specialist);
      if (q.marker === 'fuite') expect(q.specialist, q.id).toBe('plombier');
      if (q.mystery) expect(q.specialist, q.id).toBe('detective');
    }
    expect(quests.filter((q) => q.specialist === 'plombier').length).toBeGreaterThanOrEqual(10);
    expect(quests.filter((q) => q.specialist === 'detective').length).toBe(2);
  });

  it('chaque quête a un sprite de marqueur existant', () => {
    for (const q of quests) {
      expect(sprite('marker_' + (q.marker ?? q.id)), 'marker_' + (q.marker ?? q.id)).toBe(true);
    }
  });

  it('sprites du décor présents : 3 panoramas, façade, logo, hall, 8 salles, vacant et 5 niveaux d’évolution', () => {
    const names = [
      'background_day',
      'background_dusk',
      'background',
      'facade',
      'logo',
      'lobby_ground',
      'lobby_stair',
      'room_vacant',
      ...Array.from({ length: 8 }, (_, i) => 'room_' + i),
      ...[1, 2, 3, 4, 5].flatMap((l) => [`lobby_lvl${l}`, `facade_lvl${l}`, `crown_lvl${l}`, `badge_lvl${l}`])
    ];
    for (const n of names) expect(sprite(n), n).toBe(true);
  });
});
