import { describe, it, expect, vi, afterEach } from 'vitest';
import { TimeSystem } from '../src/core/TimeSystem';
import { CONFIG } from '../src/core/GameConfig';

afterEach(() => vi.restoreAllMocks());

describe('TimeSystem.computeCycleWeights (cycle jour/nuit complet)', () => {
  it('poids dans [0,1] et somme ≈ 1 sur toute la journée', () => {
    for (let i = 0; i < 200; i++) {
      const w = TimeSystem.computeCycleWeights(i / 200);
      for (const v of [w.day, w.dusk, w.night]) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
      expect(w.day + w.dusk + w.night).toBeCloseTo(1, 6);
    }
  });

  it('phases : aube → jour → crépuscule → nuit → pré-aube', () => {
    expect(TimeSystem.computeCycleWeights(0.02).phase).toBe('dawn');
    expect(TimeSystem.computeCycleWeights(0.12).phase).toBe('day');
    expect(TimeSystem.computeCycleWeights(0.32).phase).toBe('day');
    expect(TimeSystem.computeCycleWeights(0.55).phase).toBe('dusk');
    expect(TimeSystem.computeCycleWeights(0.62).phase).toBe('dusk');
    expect(TimeSystem.computeCycleWeights(0.66).phase).toBe('night');
    expect(TimeSystem.computeCycleWeights(0.8).phase).toBe('night');
    expect(TimeSystem.computeCycleWeights(0.97).phase).toBe('night');
  });

  it('jour plein à midi, nuit pleine le soir, fondu continu aux frontières', () => {
    const day = TimeSystem.computeCycleWeights(0.32);
    expect(day.day).toBe(1);
    expect(day.dusk).toBe(0);
    const night = TimeSystem.computeCycleWeights(0.8);
    expect(night.night).toBe(1);
    expect(night.day).toBe(0);
    const dusk = TimeSystem.computeCycleWeights(0.545);
    expect(dusk.day).toBeGreaterThan(0);
    expect(dusk.dusk).toBeGreaterThan(0);
  });

  it('p = 0 tombe en aube/nuit et les valeurs négatives sont enveloppées', () => {
    const w0 = TimeSystem.computeCycleWeights(0);
    expect(w0.phase).toBe('dawn');
    expect(w0.night).toBe(1);
    const wn = TimeSystem.computeCycleWeights(-0.2);
    expect(wn.phase).toBe('night');
    expect(wn.night).toBe(1);
  });
});

describe('TimeSystem.update (boucle de temps, jour de 180 s)', () => {
  it('démarre le matin à 8h (1/12 de la journée depuis 6h)', () => {
    expect(CONFIG.dayDuration).toBe(180);
    const ts = new TimeSystem(() => {});
    expect(ts.progress).toBeCloseTo(2 / 24, 5);
    expect(ts.isNight).toBe(false);
    ts.update(10);
    expect(ts.progress).toBeCloseTo(2 / 24 + 10 / CONFIG.dayDuration, 5);
    expect(ts.isNight).toBe(false);
  });

  it('change de jour à minuit (0.75 * dayDuration) et déclenche le callback une seule fois', () => {
    const onDay = vi.fn();
    const ts = new TimeSystem(onDay);
    ts.update(CONFIG.dayDuration * 0.75 - CONFIG.dayDuration * (2 / 24) - 0.5);
    expect(onDay).not.toHaveBeenCalled();
    ts.update(1);
    expect(onDay).toHaveBeenCalledTimes(1);
    expect(ts.progress).toBeCloseTo(0.75 + 0.5 / CONFIG.dayDuration, 5);
  });

  it('pluie au changement de jour : 30 % de chance', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.29);
    const ts1 = new TimeSystem(() => {});
    ts1.update(CONFIG.dayDuration);
    expect(ts1.raining).toBe(true);

    vi.spyOn(Math, 'random').mockReturnValue(0.3);
    const ts2 = new TimeSystem(() => {});
    ts2.update(CONFIG.dayDuration);
    expect(ts2.raining).toBe(false);
  });
});

describe('TimeSystem — correspondance heure / cycle jour-nuit (frise 6h / midi / 18h)', () => {
  it('la journée démarre à 6h (aube, p=0) : hourAt et progressAtHour sont inverses', () => {
    expect(TimeSystem.DAY_START_HOUR).toBe(6);
    expect(TimeSystem.hourAt(0)).toBe(6);
    expect(TimeSystem.hourAt(0.25)).toBe(12);
    expect(TimeSystem.hourAt(0.5)).toBe(18);
    expect(TimeSystem.hourAt(0.75)).toBe(0);
    expect(TimeSystem.hourAt(1)).toBe(6);
    expect(TimeSystem.hourAt(-0.25)).toBe(0);
    expect(TimeSystem.progressAtHour(6)).toBe(0);
    expect(TimeSystem.progressAtHour(12)).toBe(0.25);
    expect(TimeSystem.progressAtHour(18)).toBe(0.5);
    expect(TimeSystem.progressAtHour(0)).toBe(0.75);
    for (let h = 0; h < 24; h++) {
      expect(TimeSystem.hourAt(TimeSystem.progressAtHour(h))).toBeCloseTo(h, 9);
    }
  });

  it('cohérent avec le cycle jour/nuit : 6h = aube, midi = plein jour, 18h = début du crépuscule, minuit = nuit pleine', () => {
    expect(TimeSystem.computeCycleWeights(TimeSystem.progressAtHour(6)).phase).toBe('dawn');
    const midi = TimeSystem.computeCycleWeights(TimeSystem.progressAtHour(12));
    expect(midi.phase).toBe('day');
    expect(midi.day).toBe(1);
    expect(TimeSystem.computeCycleWeights(TimeSystem.progressAtHour(18) + 1e-9).dusk).toBeGreaterThan(0);
    const minuit = TimeSystem.computeCycleWeights(TimeSystem.progressAtHour(0));
    expect(minuit.phase).toBe('night');
    expect(minuit.night).toBe(1);
  });
});

describe('TimeSystem.skipNight (chantier 03 : passer la nuit)', () => {
  const moveToHour = (ts: TimeSystem, hour: number): void => {
    const from = TimeSystem.hourAt(ts.progress);
    let diff = (hour - from + 24) % 24;
    ts.update((diff / 24) * CONFIG.dayDuration);
  };

  it('avant minuit (>= 21h) : déclenche onNewDay exactement une fois et arrive à ~06h50', () => {
    const onDay = vi.fn();
    const ts = new TimeSystem(onDay);
    moveToHour(ts, 22);
    expect(onDay).not.toHaveBeenCalled();
    expect(ts.skipNight()).toBe(true);
    expect(onDay).toHaveBeenCalledTimes(1);
    expect(TimeSystem.hourAt(ts.progress)).toBeCloseTo(6.83, 2);
  });

  it('après minuit (< 6h30) : saute directement à ~06h50 sans redéclencher onNewDay', () => {
    const onDay = vi.fn();
    const ts = new TimeSystem(onDay);
    moveToHour(ts, 3);
    expect(onDay).toHaveBeenCalledTimes(1); // minuit traversé en cours de route
    onDay.mockClear();
    expect(ts.skipNight()).toBe(true);
    expect(onDay).not.toHaveBeenCalled();
    expect(TimeSystem.hourAt(ts.progress)).toBeCloseTo(6.83, 2);
  });

  it('refusé en pleine journée (ex. 14h) : rien ne bouge, onNewDay non déclenché', () => {
    const onDay = vi.fn();
    const ts = new TimeSystem(onDay);
    moveToHour(ts, 14);
    const before = ts.progress;
    expect(ts.skipNight()).toBe(false);
    expect(onDay).not.toHaveBeenCalled();
    expect(ts.progress).toBe(before);
  });

  it('refusé si une urgence non planifiée est en attente (callback isBlocked)', () => {
    const onDay = vi.fn();
    const ts = new TimeSystem(onDay);
    moveToHour(ts, 22);
    expect(ts.skipNight(() => true)).toBe(false);
    expect(onDay).not.toHaveBeenCalled();
    expect(TimeSystem.hourAt(ts.progress)).toBeCloseTo(22, 2);
  });
});
