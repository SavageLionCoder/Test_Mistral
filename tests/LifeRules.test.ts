import { describe, it, expect } from 'vitest';
import { LifeRules } from '../src/core/LifeRules';
import { CONFIG } from '../src/core/GameConfig';
import type { ResidentData } from '../src/core/types';

const resident = (id: string, wealth?: ResidentData['wealth'], shady = false): ResidentData => ({
  id,
  name: id,
  color: '#fff',
  apartment: -1,
  wealth,
  shady: shady || undefined
});

describe('LifeRules : états par défaut', () => {
  it('defaultResidentLife / defaultBuildingLife', () => {
    expect(LifeRules.defaultResidentLife()).toEqual({ rest: CONFIG.lifeRestStart, career: 0, warnings: 0, infested: false, shadyVisits: 0 });
    const b = LifeRules.defaultBuildingLife();
    expect(b.label).toBe('banal');
    expect(b.security).toBe(CONFIG.lifeSecurityStart);
    expect(b.noise).toEqual({});
  });
});

describe('LifeRules : heures', () => {
  it('isSleepHour : 22h-6h', () => {
    expect(LifeRules.isSleepHour(22)).toBe(true);
    expect(LifeRules.isSleepHour(5)).toBe(true);
    expect(LifeRules.isSleepHour(6)).toBe(false);
    expect(LifeRules.isSleepHour(12)).toBe(false);
  });
  it('isNightHour : 18h-6h', () => {
    expect(LifeRules.isNightHour(23)).toBe(true);
    expect(LifeRules.isNightHour(3)).toBe(true);
    expect(LifeRules.isNightHour(12)).toBe(false);
  });
});

describe('LifeRules : bruit par appartement', () => {
  it('calme total = 0', () => {
    expect(LifeRules.apartmentNoise({ urgence: 0, belowUrgence: 0, upkeep: 100, floor: 0, infested: false, shadyVisits: 0 })).toBe(0);
  });
  it('quête urgence 3 chez soi = poids max ; le dessous reçoit une fraction propagée', () => {
    expect(LifeRules.apartmentNoise({ urgence: 3, belowUrgence: 0, upkeep: 100, floor: 1, infested: false, shadyVisits: 0 })).toBe(CONFIG.lifeNoiseByUrgence[2]);
    const below = LifeRules.apartmentNoise({ urgence: 0, belowUrgence: 3, upkeep: 100, floor: 1, infested: false, shadyVisits: 0 });
    expect(below).toBe(Math.round(CONFIG.lifeNoiseByUrgence[2] * CONFIG.lifeNoiseBelowFactor));
  });
  it('parties communes dégradées : le RDC pèse plus que l\u2019étage', () => {
    const rdc = LifeRules.apartmentNoise({ urgence: 0, belowUrgence: 0, upkeep: 40, floor: 0, infested: false, shadyVisits: 0 });
    const etage = LifeRules.apartmentNoise({ urgence: 0, belowUrgence: 0, upkeep: 40, floor: 2, infested: false, shadyVisits: 0 });
    expect(rdc).toBeGreaterThan(etage);
  });
  it('infestation et fréquentation douteuse ajoutent du bruit, clamp à 100', () => {
    const n = LifeRules.apartmentNoise({ urgence: 3, belowUrgence: 3, upkeep: 0, floor: 0, infested: true, shadyVisits: 3 });
    expect(n).toBe(100);
    const i = LifeRules.apartmentNoise({ urgence: 0, belowUrgence: 0, upkeep: 100, floor: 1, infested: true, shadyVisits: 0 });
    expect(i).toBe(CONFIG.lifeInfestNoise);
  });
});

describe('LifeRules : repos', () => {
  it('restaure la nuit chez soi, pénalisée par le bruit', () => {
    expect(LifeRules.restDeltaForHour(23, 0, 'present', 'day')).toBe(CONFIG.lifeRestPerSleepHour);
    expect(LifeRules.restDeltaForHour(23, 100, 'present', 'day')).toBe(Math.max(-10, CONFIG.lifeRestPerSleepHour - 100 * CONFIG.lifeNoiseRestPenalty));
  });
  it('draine le jour, au travail, et en vacances ça regagne', () => {
    expect(LifeRules.restDeltaForHour(12, 0, 'present', 'day')).toBe(-CONFIG.lifeRestDrainAwakeHour);
    expect(LifeRules.restDeltaForHour(12, 0, 'work', 'day')).toBe(-1);
    expect(LifeRules.restDeltaForHour(12, 0, 'vacation', 'day')).toBe(3);
  });
  it('travailleur de nuit dort le jour quand présent', () => {
    expect(LifeRules.restDeltaForHour(10, 0, 'present', 'night')).toBe(CONFIG.lifeRestNightShiftPerHour);
    expect(LifeRules.restDeltaForHour(23, 0, 'work', 'night')).toBe(-CONFIG.lifeRestDrainAwakeHour);
  });
});

describe('LifeRules : performance et carrière', () => {
  it('performanceOf : max quand tout va bien, 0 quand tout va mal', () => {
    expect(LifeRules.performanceOf(100, 100, 0)).toBe(100);
    expect(LifeRules.performanceOf(0, 0, 100)).toBe(0);
  });
  it('careerEvent : promotion si perf haute, avertissement puis licenciement/redoublement si perf basse', () => {
    expect(LifeRules.careerEvent(80, 'work', 0, 0)).toBe('promotion');
    expect(LifeRules.careerEvent(80, 'work', 0, 0.99)).toBeNull();
    expect(LifeRules.careerEvent(30, 'work', 0, 0.99)).toBe('warning');
    expect(LifeRules.careerEvent(30, 'work', 1, 0.99)).toBe('fired');
    expect(LifeRules.careerEvent(30, 'study', 1, 0.99)).toBe('redoublement');
    expect(LifeRules.careerEvent(30, 'study', 0, 0.99)).toBe('warning');
    expect(LifeRules.careerEvent(50, 'retired', 0, 0)).toBeNull();
    expect(LifeRules.careerEvent(50, 'home', 0, 0)).toBeNull();
    expect(LifeRules.careerEvent(50, 'unemployed', 0, 0)).toBe('hired');
    expect(LifeRules.careerEvent(50, 'unemployed', 0, 0.99)).toBeNull();
  });
  it('applyCareer : paliers -2..+2', () => {
    const l0 = LifeRules.defaultResidentLife();
    expect(LifeRules.applyCareer(l0, 'promotion').career).toBe(1);
    expect(LifeRules.applyCareer({ ...l0, career: 2 }, 'promotion').career).toBe(2);
    expect(LifeRules.applyCareer(l0, 'warning').warnings).toBe(1);
    expect(LifeRules.applyCareer({ ...l0, warnings: 1 }, 'fired').career).toBe(-2);
    expect(LifeRules.applyCareer({ ...l0, career: -2 }, 'hired').career).toBe(0);
    expect(LifeRules.applyCareer(l0, 'redoublement').career).toBe(-1);
  });
  it('careerLabel', () => {
    expect(LifeRules.careerLabel(-2)).toBe('Au chômage');
    expect(LifeRules.careerLabel(0)).toBe('Stable');
    expect(LifeRules.careerLabel(2)).toBe('Promu');
  });
});

describe('LifeRules : loyer selon richesse et carrière', () => {
  it('pauvre/mid/riche + bonus carrière, 0 au chômage', () => {
    const l0 = LifeRules.defaultResidentLife();
    expect(LifeRules.rentForResident(resident('a', 'poor'), l0)).toBe(CONFIG.rentPerApartment - 1);
    expect(LifeRules.rentForResident(resident('b', 'mid'), l0)).toBe(CONFIG.rentPerApartment);
    expect(LifeRules.rentForResident(resident('c', 'rich'), l0)).toBe(CONFIG.rentPerApartment + 2);
    expect(LifeRules.rentForResident(resident('d', 'mid'), { ...l0, career: 2 })).toBe(CONFIG.rentPerApartment + 2);
    expect(LifeRules.rentForResident(resident('e', 'mid'), { ...l0, career: -2 })).toBe(0);
    expect(LifeRules.rentForResident(resident('f', 'poor'), { ...l0, career: -1 })).toBe(CONFIG.rentPerApartment - 2);
  });
});

describe('LifeRules : score et label de l\u2019immeuble', () => {
  it('buildingScore : 100 partout = 100, 0 partout = 0', () => {
    expect(LifeRules.buildingScore({ upkeep: 100, security: 100, avgNoise: 0, avgMorale: 100, avgWealth: 100, reputation: 100 })).toBe(100);
    expect(LifeRules.buildingScore({ upkeep: 0, security: 0, avgNoise: 100, avgMorale: 0, avgWealth: 0, reputation: 0 })).toBe(0);
  });
  it('labelForScore : taudis < delabre < banal < soigné < prestige', () => {
    expect(LifeRules.labelForScore(10)).toBe('taudis');
    expect(LifeRules.labelForScore(CONFIG.lifeLabelTaudis)).toBe('delabre');
    expect(LifeRules.labelForScore(50)).toBe('banal');
    expect(LifeRules.labelForScore(CONFIG.lifeLabelSoigne)).toBe('soigne');
    expect(LifeRules.labelForScore(99)).toBe('prestige');
    expect(LifeRules.labelText('taudis')).toBe('Taudis');
    expect(LifeRules.labelText('prestige')).toBe('Prestige');
  });
});

describe('LifeRules : pool d\u2019arrivants filtré par label', () => {
  const pool = [resident('pauvre', 'poor'), resident('shady', undefined, true), resident('riche', 'rich'), resident('mid', 'mid')];
  it('taudis/délabré -> pauvres ou peu recommandables', () => {
    const ids = LifeRules.poolCandidatesForLabel('taudis', pool).map((r) => r.id);
    expect(ids).toContain('pauvre');
    expect(ids).toContain('shady');
    expect(ids).not.toContain('riche');
  });
  it('soigné/prestige -> aisés (rich/mid)', () => {
    const ids = LifeRules.poolCandidatesForLabel('prestige', pool).map((r) => r.id);
    expect(ids).toEqual(['riche', 'mid']);
  });
  it('banal -> tout le pool ; repli sur tout le pool si aucun candidat préféré', () => {
    expect(LifeRules.poolCandidatesForLabel('banal', pool).length).toBe(4);
    const onlyRich = [resident('riche', 'rich')];
    expect(LifeRules.poolCandidatesForLabel('taudis', onlyRich).length).toBe(1);
  });
});

describe('LifeRules : départs volontaires et propagation', () => {
  it('shouldLeaveForLabel : taudis + aisé + moral correct', () => {
    expect(LifeRules.shouldLeaveForLabel('taudis', resident('a', 'mid'), 50)).toBe(true);
    expect(LifeRules.shouldLeaveForLabel('taudis', resident('a', 'poor'), 50)).toBe(false);
    expect(LifeRules.shouldLeaveForLabel('taudis', resident('a', 'mid'), 30)).toBe(false);
    expect(LifeRules.shouldLeaveForLabel('banal', resident('a', 'mid'), 50)).toBe(false);
  });
  it('verticalNeighbors : dessus/dessous même colonne', () => {
    expect(LifeRules.verticalNeighbors(3, 2, 8)).toEqual([1, 5]);
    expect(LifeRules.verticalNeighbors(0, 2, 8)).toEqual([2]);
    expect(LifeRules.verticalNeighbors(7, 2, 8)).toEqual([5]);
  });
  it('burglaryChance augmente quand la sécurité baisse', () => {
    expect(LifeRules.burglaryChance(100)).toBe(CONFIG.lifeBurglaryBaseChance);
    expect(LifeRules.burglaryChance(0)).toBeGreaterThan(LifeRules.burglaryChance(100));
  });
});

describe('LifeRules : pondération de spawn', () => {
  it('nuit bruyante -> quêtes de nuit avantagées ; immeuble dégradé -> urgentes avantagées', () => {
    const nightCtx = { phase: 'night' as const, avgNoise: 60, label: 'banal' as const };
    expect(LifeRules.spawnWeight({ when: 'night', urgence: 1 }, nightCtx)).toBe(1 + CONFIG.lifeSpawnNightNoiseWeight);
    expect(LifeRules.spawnWeight({ when: 'day', urgence: 1 }, nightCtx)).toBe(1);
    const taudisCtx = { phase: 'day' as const, avgNoise: 0, label: 'taudis' as const };
    expect(LifeRules.spawnWeight({ urgence: 3 }, taudisCtx)).toBe(1 + CONFIG.lifeSpawnDegradeUrgenceWeight);
    expect(LifeRules.spawnWeight({ urgence: 1 }, taudisCtx)).toBe(1);
  });
  it('weightedPick : pondéré, déterministe avec rand fixé, undefined si vide', () => {
    expect(LifeRules.weightedPick([], () => 1, 0)).toBeUndefined();
    const items = ['a', 'b'];
    expect(LifeRules.weightedPick(items, (x) => (x === 'a' ? 3 : 1), 0.5)).toBe('a'); // r=2 < 3
    expect(LifeRules.weightedPick(items, (x) => (x === 'a' ? 3 : 1), 0.9)).toBe('b'); // r=3.6-3=0.6 >= 1? -> b
  });
  it('avgNoise', () => {
    expect(LifeRules.avgNoise({})).toBe(0);
    expect(LifeRules.avgNoise({ '0': 10, '1': 20 })).toBe(15);
  });
});
