import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { GameManager } from '../src/core/GameManager';
import { BuildingEventSystem } from '../src/systems/BuildingEventSystem';
import { QuestSystem } from '../src/systems/QuestSystem';
import type { Building } from '../src/world/Building';
import type { BuildingEventData, QuestData } from '../src/core/types';

const uiBridgeMock = vi.hoisted(() => ({
  spawnCard: vi.fn(() => null),
  spawnBubble: vi.fn(() => null),
  removeCard: vi.fn(),
  removeBubble: vi.fn(),
  showSheet: vi.fn(),
  hideSheet: vi.fn(),
  showInvestigation: vi.fn(),
  hideInvestigation: vi.fn(),
  toast: vi.fn(),
  floatText: vi.fn(),
  flash: vi.fn()
}));
vi.mock('../src/ui/UiBridge', () => ({
  uiBridge: uiBridgeMock,
  callBridge: (k: keyof typeof uiBridgeMock, ...args: unknown[]) =>
    (uiBridgeMock[k] as (...a: unknown[]) => unknown)(...args)
}));
vi.mock('../src/audio', () => ({
  sfx: { tap: vi.fn(), newQuest: vi.fn(), clue: vi.fn(), success: vi.fn(), win: vi.fn(), error: vi.fn(), gameover: vi.fn() },
  haptic: vi.fn(),
  setSfxEnabled: vi.fn()
}));

const eventsFixture: BuildingEventData[] = [
  {
    id: 'inspection_sanitaire',
    title: 'Inspection sanitaire',
    description: 'Les services sanitaires passent vérifier les parties communes.',
    noticeDays: 2,
    kind: 'inspection',
    condition: { type: 'commonMin', minValue: 70 },
    success: { money: 15, reputation: 6, toast: 'Inspection réussie : immeuble irréprochable.' },
    failure: { money: -15, reputation: -8, toast: 'Inspection ratée : rappel à l\u2019ordre.' }
  },
  {
    id: 'alerte_tempete',
    title: 'Alerte tempête',
    description: 'Un coup de vent est annoncé sur la région.',
    noticeDays: 2,
    kind: 'storm',
    condition: { type: 'workLevel', element: 'toit', minValue: 1 },
    success: { money: 0, reputation: 4, toast: 'Le toit a tenu bon.' },
    failure: {
      money: 0, reputation: 0, spawnQuests: ['conc_tuiles_vent', 'conc_coupure_courant'],
      degradeArea: { id: 'toit', amount: -20 },
      toast: 'Le vent a arraché des tuiles !'
    }
  },
  {
    id: 'coupure_eau',
    title: 'Coupure d\u2019eau municipale',
    description: 'La ville coupera l\u2019eau pour travaux.',
    noticeDays: 1,
    kind: 'water_cut',
    condition: { type: 'slotBlock', blockedSlot: 'matin' },
    success: { money: 0, reputation: 0, toast: 'Coupure d\u2019eau : le créneau Matin est bloqué pour la plomberie.' },
    failure: { money: 0, reputation: 0, toast: 'Coupure d\u2019eau : le créneau Matin est bloqué pour la plomberie.' }
  }
];

let gm: GameManager;
let events: BuildingEventSystem;

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear()
  });
  gm = new GameManager();
  gm.building = { columns: 2, commonAreas: [{ id: 'hall', name: 'Hall', condition: 80 }, { id: 'toit', name: 'Toit', condition: 50 }] } as any;
  const quests = new QuestSystem({ apartments: [] } as unknown as Building);
  events = new BuildingEventSystem(quests);
  events.setData(eventsFixture);
  vi.spyOn(Math, 'random').mockReturnValue(0);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('BuildingEventSystem — chantier 04 : événements annoncés', () => {
  it('aucun événement avant J3 ; annonce à J3 pour J+2 avec toast d\u2019alerte', () => {
    gm.day = 2;
    events.onNewDay();
    expect(gm.upcomingEvent).toBeNull();
    gm.day = 3;
    events.onNewDay();
    expect(gm.upcomingEvent).toMatchObject({ id: eventsFixture[0].id, announcedDay: 3, triggerDay: 5 });
    expect(uiBridgeMock.toast).toHaveBeenCalled();
  });

  it('résolution au jour J+2 : succès si toutes les parties communes >= 70', () => {
    gm.commonAreas = { hall: 80, paliers: 75, cave: 72, toit: 90 };
    gm.upcomingEvent = { id: 'inspection_sanitaire', announcedDay: 3, triggerDay: 5 };
    gm.day = 5;
    const moneyBefore = gm.money;
    const repBefore = gm.reputation;
    events.onNewDay();
    expect(gm.upcomingEvent).toBeNull();
    expect(gm.money).toBe(moneyBefore + 15);
    expect(gm.reputation).toBe(repBefore + 6);
    expect(gm.lastEventDay).toBe(5);
  });

  it('résolution en échec : malus + quêtes de crise spawnées (tempête sans travaux toit)', () => {
    gm.commonAreas = { toit: 50 };
    gm.upcomingEvent = { id: 'alerte_tempete', announcedDay: 3, triggerDay: 5 };
    gm.day = 5;
    const spawn = vi.fn();
    (events as any).quests = { spawnQuest: spawn };
    gm.conciergeQuests = [{ id: 'conc_tuiles_vent' } as any, { id: 'conc_coupure_courant' } as any];
    events.onNewDay();
    expect(spawn).toHaveBeenCalledTimes(2);
    expect(gm.commonAreas['toit']).toBe(30); // 50 - 20
  });

  it('cooldown : pas de nouvel événement avant 4 jours après le précédent', () => {
    gm.day = 3;
    events.onNewDay();
    expect(gm.upcomingEvent).not.toBeNull();
    gm.upcomingEvent = null;
    gm.day = 6; // 6 - 3 = 3 < 4
    events.onNewDay();
    expect(gm.upcomingEvent).toBeNull();
    gm.day = 7; // 7 - 3 = 4
    events.onNewDay();
    expect(gm.upcomingEvent).not.toBeNull();
  });

  it('coupure d\u2019eau : le créneau matin du jour cible est bloqué pour plomberie/entretien uniquement', () => {
    gm.upcomingEvent = { id: 'coupure_eau', announcedDay: 3, triggerDay: 4 };
    const plumb = { specialist: 'plombier' } as unknown as QuestData;
    const maint = { maintenance: 'nettoyage' } as unknown as QuestData;
    const other = { id: 'x' } as unknown as QuestData;
    expect(events.isSlotBlocked(4, 'matin', plumb)).toBe(true);
    expect(events.isSlotBlocked(4, 'matin', maint)).toBe(true);
    expect(events.isSlotBlocked(4, 'aprem', plumb)).toBe(false);
    expect(events.isSlotBlocked(5, 'matin', plumb)).toBe(false);
    expect(events.isSlotBlocked(4, 'matin', other)).toBe(false);
  });

  it('sauvegarde / rechargement de upcomingEvent (rétrocompatible : absent des vieilles saves)', () => {
    gm.upcomingEvent = { id: 'inspection_sanitaire', announcedDay: 3, triggerDay: 5 };
    gm.lastEventDay = 2;
    gm.save();
    const gm2 = new GameManager();
    gm2.load();
    expect(gm2.upcomingEvent).toEqual({ id: 'inspection_sanitaire', announcedDay: 3, triggerDay: 5 });
    expect(gm2.lastEventDay).toBe(2);
  });
});

describe('public/data/events.json — schéma & cohérence', () => {
  const root = path.resolve(__dirname, '..');
  const data = JSON.parse(fs.readFileSync(path.join(root, 'public/data/events.json'), 'utf-8')) as BuildingEventData[];
  const concierge = JSON.parse(fs.readFileSync(path.join(root, 'public/data/concierge_quests.json'), 'utf-8')) as QuestData[];

  it('6 à 8 événements avec champs obligatoires et noticeDays >= 1', () => {
    expect(data.length).toBeGreaterThanOrEqual(6);
    expect(data.length).toBeLessThanOrEqual(8);
    for (const ev of data) {
      expect(ev.id).toBeTruthy();
      expect(ev.title).toBeTruthy();
      expect(ev.noticeDays).toBeGreaterThanOrEqual(1);
      expect(['inspection', 'storm', 'vip', 'water_cut', 'audit', 'festival']).toContain(ev.kind);
      expect(ev.condition.type).toBeTruthy();
      expect(ev.success.toast).toBeTruthy();
      expect(ev.failure.toast).toBeTruthy();
    }
  });

  it('tous les spawnQuests existent dans concierge_quests.json', () => {
    const ids = new Set(concierge.map((q) => q.id));
    for (const ev of data) {
      for (const qid of ev.failure.spawnQuests ?? []) {
        expect(ids.has(qid)).toBe(true);
      }
    }
  });
});
