export class GameRules {
  static clamp(v: number): number {
    if (v < 0) return 0;
    if (v > 100) return 100;
    return v;
  }

  static isGameOver(money: number, reputation: number): boolean {
    return money <= 0 || reputation <= 0;
  }

  static applyDeltas(
    money: number,
    reputation: number,
    suspicion: number,
    dm: number,
    dr: number,
    ds: number
  ): { money: number; reputation: number; suspicion: number } {
    return {
      money: GameRules.clamp(money + dm),
      reputation: GameRules.clamp(reputation + dr),
      suspicion: GameRules.clamp(suspicion + ds)
    };
  }
}
