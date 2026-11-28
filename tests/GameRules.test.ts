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
});
