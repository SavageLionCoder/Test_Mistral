import { describe, it, expect } from 'vitest';
import { GameRules } from '../src/core/GameRules';
import { CONFIG } from '../src/core/GameConfig';
import { freeTimeLabel } from '../src/ui/ux';

describe('GameRules — entretien de l’immeuble', () => {
  it('buildingUpkeep : 100 sans zone, moyenne arrondie des conditions sinon, clampée 0-100', () => {
    expect(GameRules.buildingUpkeep({})).toBe(100);
    expect(GameRules.buildingUpkeep({ hall: 80, cave: 70 })).toBe(75);
    expect(GameRules.buildingUpkeep({ a: 33, b: 34 })).toBe(34);
    expect(GameRules.buildingUpkeep({ a: 0, b: 0 })).toBe(0);
    expect(GameRules.buildingUpkeep({ a: -5, b: 200 })).toBe(98);
  });

  it('hasFreeTime : vrai uniquement quand aucune quête n’est en attente', () => {
    expect(GameRules.hasFreeTime(0)).toBe(true);
    expect(GameRules.hasFreeTime(1)).toBe(false);
    expect(GameRules.hasFreeTime(5)).toBe(false);
  });

  it('taskRestore : bonus de temps libre ajouté uniquement si freeTime', () => {
    expect(GameRules.taskRestore(20, false)).toBe(20);
    expect(GameRules.taskRestore(20, true)).toBe(20 + CONFIG.freeTimeRestoreBonus);
    expect(GameRules.taskRestore(20, true, 5)).toBe(25);
    expect(GameRules.taskRestore(0, true)).toBe(CONFIG.freeTimeRestoreBonus);
  });
});

describe('ux — libellé de temps libre', () => {
  it('freeTimeLabel : mentionne le bonus en temps libre, les quêtes sinon', () => {
    expect(freeTimeLabel(true)).toContain('Temps libre');
    expect(freeTimeLabel(true)).toContain('+' + CONFIG.freeTimeRestoreBonus);
    expect(freeTimeLabel(false)).toContain('attente');
    expect(freeTimeLabel(true, 7)).toContain('+7');
  });
});
