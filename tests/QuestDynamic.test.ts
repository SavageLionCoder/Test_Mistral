import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { GameRules } from '../src/core/GameRules';
import { interpolateQuest, resolveTarget } from '../src/core/QuestText';
import { isEligible, weightFor } from '../src/core/QuestFilter';
import { neighborOf, floorPosition } from '../src/world/neighbors';
import { questsJson } from './helpers/quests';
import type { QuestData, ResidentData } from '../src/core/types';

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

const res = (id: string, extra: Partial<ResidentData> = {}): ResidentData => ({
  id, name: 'Voisin ' + id, color: '#fff', apartment: 0, ...extra
});

interface AptLike {
  floor: number;
  column: number;
  index: number;
  resident: ResidentData | null;
}

const apt = (floor: number, column: number, resident: ResidentData | null, index = floor * 2 + column): AptLike =>
  ({ floor, column, index, resident });

const APTS: AptLike[] = [
  apt(0, 0, res('bas_gauche')), apt(0, 1, res('bas_droite')),
  apt(1, 0, res('milieu_gauche')), apt(1, 1, res('karim')),
  apt(2, 0, res('celeste')), apt(2, 1, null),
  apt(3, 0, res('leon')), apt(3, 1, res('haut_droite'))
];

describe('Chantier 12 — g\u00e9om\u00e9trie du voisinage', () => {
  it('neighborOf : above / below / sameFloor parmi les occupants r\u00e9els', () => {
    const a = APTS[2]; // 1A (milieu_gauche)
    expect(neighborOf(a, APTS, 'above', new Set())?.resident?.id).toBe('celeste');
    expect(neighborOf(a, APTS, 'below', new Set())?.resident?.id).toBe('bas_gauche');
    expect(neighborOf(a, APTS, 'sameFloor', new Set())?.resident?.id).toBe('karim');
    // 3e \u00e9tage colonne 0 : personne au-dessus
    expect(neighborOf(APTS[6], APTS, 'above', new Set())).toBeNull();
    // indisponible exclu
    expect(neighborOf(a, APTS, 'above', new Set(['celeste']))).toBeNull();
  });

  it('floorPosition : ground / middle / top selon les \u00e9tages ouverts', () => {
    expect(floorPosition(APTS[0], 1)).toBe('ground');
    expect(floorPosition(APTS[2], 2)).toBe('top');
    expect(floorPosition(APTS[2], 4)).toBe('middle');
    expect(floorPosition(APTS[6], 4)).toBe('top');
  });
});

describe('Chantier 12 — ciblage dynamique (QuestText)', () => {
  let gm: GameManager;
  beforeEach(() => {
    vi.stubGlobal('localStorage', memStorage());
    gm = new GameManager();
    gm.residents = APTS.filter((a) => a.resident).map((a) => a.resident!);
  });

  it('resolveTarget : above / below / sameFloor depuis l\u2019appartement du plaignant', () => {
    const q: QuestData = { id: 't1', title: 'T', description: 'd', residentId: 'milieu_gauche', mystery: false, caseId: '', choices: [], involvesQuery: 'above' };
    const caller = APTS[2];
    const target = resolveTarget(q, caller, APTS as never, gm);
    expect(target?.id).toBe('celeste');
    const q2 = { ...q, involvesQuery: 'sameFloor' as const };
    expect(resolveTarget(q2, caller, APTS as never, gm)?.id).toBe('karim');
  });

  it('resolveTarget : arc multi-parties \u2014 m\u00eame antagoniste conserv\u00e9 via gm.arcTargets', () => {
    const q1: QuestData = { id: 'arc_p1', title: 'T', description: 'd', residentId: 'milieu_gauche', mystery: false, caseId: '', choices: [], chain: 'dispute_arc', part: 1, parts: 3, involvesQuery: 'sameFloor' };
    const q2: QuestData = { ...q1, id: 'arc_p2', part: 2 };
    const caller = APTS[2];
    gm.residents.push(res('karim'));
    const t1 = resolveTarget(q1, caller, APTS as never, gm);
    expect(t1?.id).toBe('karim');
    expect(gm.arcTargets['dispute_arc']).toBe('karim');
    // M\u00eame si la g\u00e9om\u00e9trie change (karim absent), la partie 2 garde l'antagoniste
    const aptsNoKarim = APTS.map((a) => (a.resident?.id === 'karim' ? { ...a, resident: null } : a));
    expect(resolveTarget(q2, caller, aptsNoKarim as never, gm)?.id).toBe('karim');
  });

  it('interpolateQuest : jetons {caller}/{target}/{callerApt}/{targetApt}/{callerFloor} dans titre, description et choix', () => {
    const q: QuestData = {
      id: 'i1',
      title: 'Bruit chez {target}',
      description: '{caller} ({callerApt}, \u00e9tage {callerFloor}) se plaint de {target} ({targetApt}).',
      residentId: 'milieu_gauche', mystery: false, caseId: '',
      choices: [{ label: 'Parler \u00e0 {target}', money: 0, reputation: 1, result: '{target} est d\u2019accord.' }],
      involvesQuery: 'sameFloor'
    };
    const caller = APTS[2];
    const target = APTS[3].resident!;
    const out = interpolateQuest(q, { caller: caller.resident!, callerLabel: '1A', target, targetLabel: '1B', callerFloor: 1 });
    expect(out.title).toBe('Bruit chez Voisin karim');
    expect(out.description).toContain('Voisin milieu_gauche (1A');
    expect(out.description).toContain('\u00e9tage 1');
    expect(out.description).toContain('Voisin karim (1B');
    expect(out.choices[0].label).toBe('Parler \u00e0 Voisin karim');
    expect(out.choices[0].result).toContain('Voisin karim est d\u2019accord');
    expect(out.involves).toBe('karim');
  });
});

describe('Chantier 12 — filtrage unifi\u00e9 (QuestFilter)', () => {
  let gm: GameManager;
  beforeEach(() => {
    vi.stubGlobal('localStorage', memStorage());
    gm = new GameManager();
    gm.residents = APTS.filter((a) => a.resident).map((a) => a.resident!);
  });

  const ctx = (over: Record<string, unknown> = {}) =>
    ({ gm, phase: 'day', apartments: APTS, buildingLevel: 1, unlockedFloors: 4, raining: false, ...over }) as never;

  it('isEligible : minLevel / phase / floorPosition / hasAbove / minTrust / lifeState', () => {
    const base: QuestData = { id: 'e1', title: 'T', description: 'd', residentId: 'milieu_gauche', mystery: false, caseId: '', choices: [] };
    expect(isEligible(base, ctx())).toBe(true);
    expect(isEligible({ ...base, requires: { minLevel: 3 } }, ctx())).toBe(false);
    expect(isEligible({ ...base, requires: { phase: 'night' } }, ctx())).toBe(false);
    expect(isEligible({ ...base, requires: { phase: ['day', 'night'] } }, ctx())).toBe(true);
    expect(isEligible({ ...base, requires: { floorPosition: 'top' } }, ctx())).toBe(false);
    expect(isEligible({ ...base, requires: { floorPosition: 'middle' } }, ctx())).toBe(true);
    expect(isEligible({ ...base, requires: { hasAbove: true } }, ctx())).toBe(true);
    expect(isEligible({ ...base, requires: { hasAbove: false } }, ctx())).toBe(false); // voisin occup\u00e9 au-dessus => \u00ab personne au-dessus \u00bb viol\u00e9
    expect(isEligible({ ...base, requires: { minOccupied: 50 } }, ctx())).toBe(false);
    expect(isEligible({ ...base, requires: { minTrust: 2 } }, ctx())).toBe(false);
  });

  it('isEligible : involvesQuery sans voisin valide \u2192 in\u00e9ligible', () => {
    const q: QuestData = { id: 'e2', title: 'T', description: 'd', residentId: 'leon', mystery: false, caseId: '', choices: [], involvesQuery: 'above' };
    expect(isEligible(q, ctx())).toBe(false); // personne au-dessus du 3A
  });

  it('weightFor : cat\u00e9gorie d\u00e9j\u00e0 tir\u00e9e aujourd\u2019hui \u2192 0 ; qu\u00eate d\u00e9j\u00e0 vue \u2192 poids / 4', () => {
    const q: QuestData = { id: 'w1', title: 'T', description: 'd', residentId: 'lucas', mystery: false, caseId: '', choices: [], category: 'bruit' };
    expect(weightFor(q, {}, new Set())).toBe(1);
    expect(weightFor(q, {}, new Set(['bruit']))).toBe(0);
    expect(weightFor(q, { w1: 3 }, new Set())).toBe(0.25);
  });
});

describe('Chantier 12 — arcTargets persist\u00e9s dans la sauvegarde', () => {
  it('save/load roundtrip conserve arcTargets', () => {
    vi.stubGlobal('localStorage', memStorage());
    const gm = new GameManager();
    gm.arcTargets = { dispute_arc: 'karim' };
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.arcTargets['dispute_arc']).toBe('karim');
  });
});

describe('Chantier 12 — garde-fous anti-hardcoding du catalogue', () => {
  const quests = questsJson as unknown as QuestData[];
  const labels = /\b([1-4][AB]|RDC|3e|2e|1er)\b/i;

  it('0 emplacement en dur dans tout le catalogue', () => {
    const offenders = quests.filter((q) => labels.test(q.title) || labels.test(q.description));
    expect(offenders.map((q) => q.id)).toEqual([]);
  });

  it('toutes les qu\u00eates portent une cat\u00e9gorie valide', () => {
    const cats = ['plomberie', 'bruit', 'colis', 'proprete', 'voisinage', 'administratif', 'securite', 'mystere'];
    const missing = quests.filter((q) => !q.category || !cats.includes(q.category));
    expect(missing.map((q) => q.id)).toEqual([]);
  });

  it('residentId "*" uniquement avec requires et choix r\u00e9solubles \u2014 jetons pr\u00e9sents', () => {
    const stars = quests.filter((q) => q.residentId === '*');
    for (const q of stars) {
      expect(q.requires, q.id).toBeDefined();
      expect(q.title.includes('{') || q.description.includes('{'), q.id).toBe(true);
    }
  });

  it('rayon d\u2019action : GameRules.questHours toujours d\u00e9fini pour toute qu\u00eate (sanity)', () => {
    for (const q of quests) expect(GameRules.questHours(q)).toBeGreaterThanOrEqual(0);
  });
});
