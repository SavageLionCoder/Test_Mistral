import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { AllianceSystem } from '../src/systems/AllianceSystem';
import { CONFIG } from '../src/core/GameConfig';
import type { PendingQuest } from '../src/systems/QuestSystem';
import type { BuildingData, QuestChoice, QuestData, ResidentData } from '../src/core/types';

vi.mock('../src/ui/UiBridge', () => ({
  uiBridge: {},
  callBridge: vi.fn()
}));
vi.mock('../src/audio', () => ({
  sfx: { tap: vi.fn(), newQuest: vi.fn(), clue: vi.fn(), success: vi.fn(), win: vi.fn(), error: vi.fn(), gameover: vi.fn() },
  haptic: vi.fn(),
  setSfxEnabled: vi.fn()
}));

const resident = (id: string, apartment: number, extra: Partial<ResidentData> = {}): ResidentData => ({
  id,
  name: 'Voisin ' + id,
  color: '#fff',
  apartment,
  ...extra
});

const pending = (q: Partial<QuestData>): PendingQuest => ({ data: q as QuestData, apartment: null, cardEl: null, bubbleEl: null });

let gm: GameManager;
let allies: AllianceSystem;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  gm.building = { columns: 2 } as BuildingData;
  gm.residents = [
    resident('r1', 0, { age: 30, wealth: 'mid', affinities: { r2: 1 } }),
    resident('r2', 1, { age: 35, wealth: 'mid' }),
    resident('r3', 2, { age: 60, wealth: 'rich' })
  ];
  allies = new AllianceSystem();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('AllianceSystem', () => {
  it('onQuestResolved : choix positif sur une dispute => alliance +1, négatif => -1', () => {
    allies.onQuestResolved(pending({ residentId: 'r1', involves: 'r2' }), { label: 'A', money: 0, reputation: 5, result: '' });
    expect(gm.alliances['r1|r2']).toBe(1);
    allies.onQuestResolved(pending({ residentId: 'r1', involves: 'r2' }), { label: 'B', money: 0, reputation: -4, result: '' });
    expect(gm.alliances['r1|r2']).toBe(0);
  });

  it('onQuestResolved : sans involves ou sans choix => aucun ajustement', () => {
    allies.onQuestResolved(pending({ residentId: 'r1' }), { label: 'A', money: 0, reputation: 5, result: '' });
    allies.onQuestResolved(pending({ residentId: 'r1', involves: 'r2' }), null);
    expect(gm.alliances).toEqual({});
  });

  it('affinity : somme affinité déclarée + profil (âge, richesse, palier) + historique, bornée à [-3, 3]', () => {
    // r1/r2 : affinité 1 + âge (5 <= 10) + richesse identique + même palier (apt 0 et 1, 2 colonnes) => 4 -> clamp 3
    expect(allies.affinity('r1', 'r2')).toBe(3);
    // r1/r3 : aucun lien => 0 ; ids inconnus => 0
    expect(allies.affinity('r1', 'r3')).toBe(0);
    expect(allies.affinity('r1', 'inconnu')).toBe(0);
    gm.adjustAlliance('r1', 'r2', -3);
    expect(allies.affinity('r1', 'r2')).toBe(0); // 3 + (-3)
  });

  it('blocBonus : taille du plus grand bloc uni (affinité >= 2) moins 1', () => {
    // Sans alliance, r1-r2 ont une affinité de base de 3 => bloc de 2 => bonus 1
    expect(allies.blocBonus()).toBe(1);
    gm.alliances = {};
    gm.residents = [resident('a', 0, { age: 20 }), resident('b', 1, { age: 80 }), resident('c', 2, { age: 21 })];
    // a-c : même palier non (0 et 2 => paliers 0 et 1), âge 1 => 1 < 2 ; aucun bloc > 1 => bonus 0
    expect(allies.blocBonus()).toBe(0);
  });
});

describe('AllianceSystem (jauge "aimé" sur les disputes)', () => {
  it('onQuestResolved dispute : gagnant +aimé, perdant -aimé (inverse si choix négatif)', () => {
    const q = { id: 'd1', residentId: 'r1', involves: 'r2' } as Partial<QuestData>;
    allies.onQuestResolved(pending(q), { label: 'A', money: 0, reputation: 2, result: '' });
    expect(gm.getLiked('r1')).toBe(CONFIG.gaugeStart + CONFIG.likedDisputeWin);
    expect(gm.getLiked('r2')).toBe(CONFIG.gaugeStart - CONFIG.likedDisputeLose);
    allies.onQuestResolved(pending(q), { label: 'B', money: 0, reputation: -2, result: '' });
    expect(gm.getLiked('r1')).toBe(CONFIG.gaugeStart);
    expect(gm.getLiked('r2')).toBe(CONFIG.gaugeStart);
  });
});
