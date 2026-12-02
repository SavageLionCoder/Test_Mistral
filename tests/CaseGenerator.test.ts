import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { buildCase, finalMysteryReady } from '../src/core/CaseGenerator';
import casesJson from '../public/data/cases.json';
import enqueteJson from '../public/data/enquete_quests.json';
import type { CaseData, QuestData, ResidentData } from '../src/core/types';

function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; }
  } as Storage;
}

const res = (id: string, over: Partial<ResidentData> = {}): ResidentData => ({
  id, name: 'Voisin ' + id, color: '#fff', apartment: 0, ...over
});

const apt = (floor: number, column: number, resident: ResidentData | null, index = floor * 2 + column) =>
  ({ floor, column, index, resident, group: { position: { x: 0, y: 0, z: 0 } } });

const RESIDENTS = [res('alice'), res('bob'), res('carol'), res('dave')];
const APTS = [
  apt(0, 0, RESIDENTS[0]), apt(0, 1, RESIDENTS[1]),
  apt(1, 0, RESIDENTS[2]), apt(1, 1, RESIDENTS[3])
];

const TEMPLATE: CaseData = {
  id: 'graffiti_escalier',
  questId: 'graffiti',
  dynamic: true,
  briefing: 'Une inscription myst\u00e9rieuse est apparue dans la cage d\u2019escalier. {victim} exige des explications.',
  clues: [],
  suspects: [],
  correct: 0,
  success: 'Le coupable avoue et nettoie tout.',
  fail: 'Mauvaise accusation.',
  money: 10,
  reputation: 8,
  clue: 'Inscription r\u00e9v\u00e8le l\u2019habitude du coupable'
};

describe('Chantier 15 \u2014 CaseGenerator : enqu\u00eates 100 % dynamiques', () => {
  let gm: GameManager;
  beforeEach(() => {
    vi.stubGlobal('localStorage', memStorage());
    gm = new GameManager();
    gm.residents = RESIDENTS;
  });

  it('buildCase : 3 suspects tir\u00e9s des r\u00e9sidents pr\u00e9sents, coupable coh\u00e9rent, indices interpol\u00e9s', () => {
    const c = buildCase(TEMPLATE, APTS as never, gm, () => 0.1);
    expect(c.suspects.length).toBe(3);
    expect(c.briefing).toContain('Voisin alice');
    const culpritName = c.suspects[c.correct];
    expect(RESIDENTS.some((r) => r.name === culpritName)).toBe(true);
    expect(c.clues.length).toBe(3);
    // indice g\u00e9ographique align\u00e9 sur l'\u00e9tage r\u00e9el du coupable
    const culprit = RESIDENTS.find((r) => r.name === culpritName)!;
    const culpritApt = APTS.find((a) => a.resident?.id === culprit.id)!;
    const geo = c.clues.find((x) => x.includes('\u00e9tage')) ?? '';
    expect(geo).toContain(String(culpritApt.floor + 1));
    // indice d'alibi innocentant explicitement un non-coupable
    expect(c.clues.some((x) => x.includes('alibi'))).toBe(true);
  });

  it('buildCase : compl\u00e8te avec un suspect ext\u00e9rieur si moins de 3 r\u00e9sidents pr\u00e9sents (Niv. 1)', () => {
    const small = [apt(0, 0, RESIDENTS[0]), apt(0, 1, RESIDENTS[1])];
    gm.residents = RESIDENTS.slice(0, 2);
    const c = buildCase(TEMPLATE, small as never, gm, () => 0.5);
    expect(c.suspects.length).toBe(3);
    expect(c.suspects.some((s) => RESIDENTS.some((r) => r.name === s))).toBe(true);
    expect(c.suspects.some((s) => !RESIDENTS.some((r) => r.name === s))).toBe(true);
  });

  it('buildCase : la Grande Enqu\u00eate Finale a 4 indices et 4 suspects', () => {
    const tpl = (casesJson as unknown as CaseData[]).find((c) => c.id === 'case_finale_lilas')!;
    expect(tpl).toBeDefined();
    const c = buildCase({ ...tpl, dynamic: true }, APTS as never, gm, () => 0.2);
    expect(c.suspects.length).toBe(4);
    expect(c.clues.length).toBe(4);
  });
});

describe('Chantier 15 \u2014 catalogue d\u2019enqu\u00eates et mini-qu\u00eates', () => {
  it('cases.json : 10 affaires + la Grande Enqu\u00eate Finale', () => {
    const cases = casesJson as unknown as CaseData[];
    expect(cases.length).toBe(11);
    expect(cases.filter((c) => c.dynamic).length).toBeGreaterThanOrEqual(8);
    const ids = new Set(cases.map((c) => c.id));
    for (const id of ['compteur_trafique', 'graffiti_escalier', 'cle_velo', 'lettre_syndic', 'plantes_fanees', 'alarme_nuit', 'fuite_vanne', 'registre_disparu', 'case_finale_lilas']) {
      expect(ids.has(id), id).toBe(true);
    }
  });

  it('enquete_quests.json : 20+ mini-qu\u00eates Enqu\u00eateur sans choix dominant, myst\u00e8res li\u00e9s \u00e0 un cas', () => {
    const quests = enqueteJson as unknown as QuestData[];
    expect(quests.length).toBeGreaterThanOrEqual(28);
    expect(quests.every((q) => q.xpTrack === 'enquete')).toBe(true);
    expect(quests.filter((q) => !q.mystery).length).toBeGreaterThanOrEqual(20);
    const cases = casesJson as unknown as CaseData[];
    for (const q of quests) {
      if (q.mystery) expect(cases.some((c) => c.id === q.caseId), `${q.id} : cas inconnu`).toBe(true);
      expect(q.category, `${q.id}`).toBeDefined();
      expect(q.choices.length, `${q.id} : au moins 3 choix`).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('Chantier 15 \u2014 Grande Enqu\u00eate Finale : d\u00e9blocage \u00e0 5 indices', () => {
  it('finalMysteryReady : d\u00e9bloqu\u00e9 d\u00e8s 5 indices globaux, une seule fois', () => {
    const gm = new GameManager();
    expect(finalMysteryReady(4, false)).toBe(false);
    expect(finalMysteryReady(5, false)).toBe(true);
    expect(finalMysteryReady(9, true)).toBe(false);
  });
});
