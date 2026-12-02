// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { GameManager } from '../src/core/GameManager';
import { StandingRules } from '../src/core/StandingRules';

describe('Chantier 18 — standing et détérioration visibles', () => {
  it('5 paliers nommés calculés depuis le score de standing', () => {
    expect(StandingRules.standingTier(29)).toBe(1);
    expect(StandingRules.standingTier(30)).toBe(2);
    expect(StandingRules.standingTier(50)).toBe(3);
    expect(StandingRules.standingTier(70)).toBe(4);
    expect(StandingRules.standingTier(85)).toBe(5);
    expect(StandingRules.standingTierName(4)).toBe('Bourgeois');
    expect(StandingRules.standingTierName(5)).toBe('Prestige Art Déco');
    expect(StandingRules.standingTierName(1)).toBe('Délaissé');
  });

  it('standingScore combine niveau, moyenne des parties communes et travaux votés', () => {
    expect(StandingRules.standingScore(1, 20, 0)).toBeLessThan(30);
    expect(StandingRules.standingScore(5, 90, 6)).toBeGreaterThanOrEqual(85);
    expect(StandingRules.standingScore(3, 60, 2)).toBeGreaterThanOrEqual(50);
    expect(StandingRules.standingScore(3, 60, 2)).toBeLessThan(70);
  });

  it('multiplicateur de loyers : Délaissé -1, Bourgeois +1, Prestige +2 (min 1 F/appartement)', () => {
    expect(StandingRules.rentModifierPerApartment(1)).toBe(-1);
    expect(StandingRules.rentModifierPerApartment(2)).toBe(0);
    expect(StandingRules.rentModifierPerApartment(3)).toBe(0);
    expect(StandingRules.rentModifierPerApartment(4)).toBe(1);
    expect(StandingRules.rentModifierPerApartment(5)).toBe(2);
    expect(StandingRules.minApartmentRent(0, 1)).toBe(1);
  });

  it('Arrêté d\u2019insalubrité : 2 jours < 25 déclenchent (amende -10 F), >= 50 lève', () => {
    let st: { insalubriteDays: number; insalubriteActive: boolean } = { insalubriteDays: 0, insalubriteActive: false };
    st = StandingRules.updateInsalubrite(st, 20);
    expect(st.insalubriteDays).toBe(1);
    expect(st.insalubriteActive).toBe(false);
    st = StandingRules.updateInsalubrite(st, 20);
    expect(st.insalubriteActive).toBe(true);
    st = StandingRules.updateInsalubrite(st, 55);
    expect(st.insalubriteActive).toBe(false);
    expect(st.insalubriteDays).toBe(0);
  });

  it('Prix de la plus belle façade : 3 jours >= 80, 1× par cycle de 6 jours (+15 F, +5 rép.)', () => {
    let st = { highCleanDays: 0, lastFacadePrizeDay: -99, facadePrizeUntilDay: -99 };
    st = StandingRules.updateFacadePrize(st, 85, 3);
    expect(st.highCleanDays).toBe(1);
    st = StandingRules.updateFacadePrize(st, 85, 4);
    st = StandingRules.updateFacadePrize(st, 85, 5);
    expect(st.highCleanDays).toBe(1); // attribution : compteur remis à 1 après le prix
    expect(st.facadePrizeUntilDay).toBe(8);
    st = StandingRules.updateFacadePrize(st, 85, 6);
    st = StandingRules.updateFacadePrize(st, 85, 7);
    const after = StandingRules.updateFacadePrize(st, 85, 8);
    expect(after.facadePrizeUntilDay).toBe(8); // pas de 2e prix avant 6 jours
  });

  it('fragilité aux intempéries : ×2 si avg < 50, 0 si >= 75, sinon neutre', () => {
    expect(StandingRules.rainFactor(40, true)).toBe(2);
    expect(StandingRules.rainFactor(80, true)).toBe(0);
    expect(StandingRules.rainFactor(60, true)).toBe(1);
    expect(StandingRules.rainFactor(40, false)).toBe(1);
  });

  it('persistance save/load des compteurs de standing', () => {
    const gm = new GameManager();
    gm.insalubriteDays = 2;
    gm.insalubriteActive = true;
    gm.highCleanDays = 1;
    gm.lastFacadePrizeDay = 3;
    gm.facadePrizeUntilDay = 6;
    gm.save();
    gm.insalubriteDays = 0;
    gm.insalubriteActive = false;
    gm.highCleanDays = 0;
    gm.lastFacadePrizeDay = -1;
    gm.facadePrizeUntilDay = -1;
    gm.load();
    expect(gm.insalubriteDays).toBe(2);
    expect(gm.insalubriteActive).toBe(true);
    expect(gm.highCleanDays).toBe(1);
    expect(gm.lastFacadePrizeDay).toBe(3);
    expect(gm.facadePrizeUntilDay).toBe(6);
  });
});
