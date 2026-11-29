import { describe, it, expect } from 'vitest';
import { GameRules } from '../src/core/GameRules';

describe('GameRules', () => {
  it('clamp limite à [0, 100]', () => {
    expect(GameRules.clamp(-5)).toBe(0);
    expect(GameRules.clamp(150)).toBe(100);
    expect(GameRules.clamp(50)).toBe(50);
  });

  it('game over si argent ou réputation à 0', () => {
    expect(GameRules.isGameOver(0, 50)).toBe(true);
    expect(GameRules.isGameOver(50, 0)).toBe(true);
    expect(GameRules.isGameOver(50, 50)).toBe(false);
  });

  it('applyDeltas applique et clamp', () => {
    const r = GameRules.applyDeltas(95, 5, 0, 10, -10, 0);
    expect(r.money).toBe(100);
    expect(r.reputation).toBe(0);
    expect(r.suspicion).toBe(0);
  });

  it('clampTrust limite l’affinité des voisins à [-2, 3]', () => {
    expect(GameRules.clampTrust(-10)).toBe(-2);
    expect(GameRules.clampTrust(10)).toBe(3);
    expect(GameRules.clampTrust(2)).toBe(2);
    expect(GameRules.trustLabel(3)).toBe('Allié fidèle');
    expect(GameRules.trustLabel(-2)).toBe('Hostile');
  });

  it('buildingTier calcule le niveau visuel de l’immeuble', () => {
    expect(GameRules.buildingTier(20, 5, 10)).toBe(0);
    expect(GameRules.buildingTier(50, 1, 0)).toBe(1);
    expect(GameRules.buildingTier(65, 1, 0)).toBe(2);
    expect(GameRules.buildingTier(50, 3, 2)).toBe(2);
    expect(GameRules.buildingTier(82, 2, 3)).toBe(3);
    expect(GameRules.buildingTier(70, 5, 6)).toBe(3);
  });
});
