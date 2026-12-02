import { describe, it, expect, beforeEach, vi } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import flashEventsJson from '../public/data/flash_events.json';
import {
  LivePulseSystem,
  canGreet,
  canSpawnCourier,
  greet,
  midTaskOffer,
  promoDiscount,
  resolveFlash,
  rollPromo,
  shouldStopFastForward,
  type FastForwardSnapshot
} from '../src/systems/LivePulseSystem';
import type { FlashEventData } from '../src/systems/LivePulseSystem';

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

const snap = (over: Partial<FastForwardSnapshot> = {}): FastForwardSnapshot => ({
  day: 1, urgentCount: 0, meetingDue: false, plannedToday: 2, ...over
});

describe('Chantier 16 \u2014 avance rapide intelligente \u23ed', () => {
  it('shouldStopFastForward : s\u2019arr\u00eate sur dol\u00e9ance urgente, conseil, fin de t\u00e2che ou changement de jour', () => {
    const base = snap();
    expect(shouldStopFastForward(base, snap())).toBe(false);
    expect(shouldStopFastForward(base, snap({ urgentCount: 1 }))).toBe(true);
    expect(shouldStopFastForward(base, snap({ meetingDue: true }))).toBe(true);
    expect(shouldStopFastForward(base, snap({ plannedToday: 1 }))).toBe(true);
    expect(shouldStopFastForward(base, snap({ day: 2, plannedToday: 2 }))).toBe(true);
  });

  it('LivePulseSystem : requestFastForward puis tick s\u2019arr\u00eate et repasse en \u00d71', () => {
    vi.stubGlobal('localStorage', memStorage());
    const pulse = new LivePulseSystem();
    expect(pulse.fastForwardActive()).toBe(false);
    pulse.requestFastForward(snap());
    expect(pulse.fastForwardActive()).toBe(true);
    expect(pulse.tick(snap())).toBe(true); // rien de notable : \u00d74 continue
    expect(pulse.tick(snap({ urgentCount: 2 }))).toBe(false); // \u00e9v\u00e9nement : stop
    expect(pulse.fastForwardActive()).toBe(false);
  });
});

describe('Chantier 16 \u2014 cartes \u00e9clair \u00e0 la vitre de la loge', () => {
  let gm: GameManager;
  beforeEach(() => {
    vi.stubGlobal('localStorage', memStorage());
    gm = new GameManager();
  });

  it('flash_events.json : 10+ situations \u00e0 2 choix 0h, deltas entiers', () => {
    const events = flashEventsJson as unknown as FlashEventData[];
    expect(events.length).toBeGreaterThanOrEqual(10);
    for (const e of events) {
      expect(e.id).toMatch(/^[a-z0-9_]+$/);
      expect(e.title.length).toBeGreaterThan(0);
      expect(e.description.length).toBeGreaterThan(0);
      expect(e.choices.length).toBe(2);
      for (const c of e.choices) {
        expect(Number.isInteger(c.money)).toBe(true);
        expect(Number.isInteger(c.reputation)).toBe(true);
        expect(c.result.length).toBeGreaterThan(0);
      }
    }
  });

  it('resolveFlash applique les deltas du choix et retourne le r\u00e9sultat', () => {
    const ev = (flashEventsJson as unknown as FlashEventData[])[0];
    const money0 = gm.money;
    const out = resolveFlash(ev, 0, gm);
    expect(out.result).toBe(ev.choices[0].result);
    expect(gm.money).toBe(money0 + ev.choices[0].money);
  });
});

describe('Chantier 16 \u2014 tourn\u00e9e artisan flash au Standard', () => {
  it('rollPromo : 1\u00d7 tous les 3 jours max, -30 % pendant 2h in-game', () => {
    const kinds = ['plombier', 'serrurier', 'detective', 'nettoyage', 'electricien'] as const;
    const promo = rollPromo(4, 10, 1, kinds, () => 0.2);
    expect(promo).not.toBeNull();
    expect(promo!.day).toBe(4);
    expect(promo!.endHour - promo!.startHour).toBe(2);
    expect(promoDiscount(promo, promo!.kind, 4, promo!.startHour + 1)).toBeCloseTo(0.7);
    expect(promoDiscount(promo, promo!.kind, 4, promo!.endHour + 1)).toBe(1);
    expect(promoDiscount(promo, 'plombier', 4, promo!.startHour)).toBe(1); // autre m\u00e9tier
    // trop t\u00f4t : pas de promo \u00e0 J2 si derni\u00e8re en J1
    expect(rollPromo(2, 10, 1, kinds, () => 0.2)).toBeNull();
  });
});

describe('Chantier 16 \u2014 salutation quotidienne et livreur express', () => {
  let gm: GameManager;
  beforeEach(() => {
    vi.stubGlobal('localStorage', memStorage());
    gm = new GameManager();
  });

  it('greet : +3 moral une seule fois par r\u00e9sident et par jour', () => {
    gm.residents = [{ id: 'r1', name: 'A', color: '#fff', apartment: 0 }];
    expect(canGreet(gm, 'r1', 1)).toBe(true);
    expect(greet(gm, 'r1', 1)).toBe(true);
    expect(greet(gm, 'r1', 1)).toBe(false);
    expect(canGreet(gm, 'r1', 2)).toBe(true);
  });

  it('canSpawnCourier : 1\u00d7/jour max pendant un cr\u00e9neau actif', () => {
    expect(canSpawnCourier(gm, 1, () => 0.1)).toBe(true);
    gm.courierSeenDay = 1;
    expect(canSpawnCourier(gm, 1, () => 0.1)).toBe(false);
    expect(canSpawnCourier(gm, 2, () => 0.1)).toBe(true);
  });
});

describe('Chantier 16 \u2014 impr\u00e9vu \u00e0 mi-parcours sur t\u00e2ches longues', () => {
  it('midTaskOffer : propos\u00e9 au passage des 50 % sur une t\u00e2che >= 3h (35 %)', () => {
    expect(midTaskOffer(0.4, 0.49, 3, () => 0.1)).toBeNull();
    const offer = midTaskOffer(0.4, 0.51, 3, () => 0.1);
    expect(offer).not.toBeNull();
    expect(offer!.perfectMoney).toBe(3);
    expect(offer!.perfectReputation).toBe(2);
    expect(midTaskOffer(0.4, 0.51, 2, () => 0.1)).toBeNull(); // t\u00e2che courte
    expect(midTaskOffer(0.4, 0.51, 3, () => 0.9)).toBeNull(); // pas de chance
  });
});
