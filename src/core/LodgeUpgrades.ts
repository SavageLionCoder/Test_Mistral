/**
 * Atelier de la loge (chantier 08) — helpers purs pour les 8 équipements
 * permanents achetables (lodge_upgrades.json).
 */
export interface LodgeUpgradeData {
  id: string;
  name: string;
  icon?: string;
  minLevel: number;
  cost: number;
  effect: string;
}

export class LodgeUpgrades {
  static hasUpgrade(owned: string[], id: string): boolean {
    return owned.includes(id);
  }

  /** Machine à espresso : +1h permanente sur le créneau Matin. */
  static morningBonusHours(owned: string[]): number {
    return LodgeUpgrades.hasUpgrade(owned, 'espresso') ? 1 : 0;
  }

  /** Standard en laiton : -20 % sur les tarifs des spécialistes. */
  static specialistDiscountFactor(owned: string[]): number {
    return LodgeUpgrades.hasUpgrade(owned, 'standard_laiton') ? 0.8 : 1;
  }

  /** Standard en laiton : délai d'intervention réduit de 1 jour. */
  static specialistDelayBonus(owned: string[]): number {
    return LodgeUpgrades.hasUpgrade(owned, 'standard_laiton') ? -1 : 0;
  }

  /** Mallette d'atelier : probabilité de récidive du bricolage maison divisée par 2. */
  static relapseMultiplier(owned: string[]): number {
    return LodgeUpgrades.hasUpgrade(owned, 'caisse_outils') ? 0.5 : 1;
  }

  /** Boîtes aux lettres sécurisées : +2 F/j de frais de gardiennage. */
  static dailyPassiveIncome(owned: string[]): number {
    return LodgeUpgrades.hasUpgrade(owned, 'boites_blindees') ? 2 : 0;
  }

  /** Samovar & salon d'accueil : +10 % d'adoption aux votes du conseil. */
  static councilVoteBonus(owned: string[]): number {
    return LodgeUpgrades.hasUpgrade(owned, 'salon_the') ? 0.1 : 0;
  }

  /** Trousseau passe-partout : accès chez les absents dès confiance 1 (au lieu de 2). */
  static trustKeyThreshold(owned: string[]): number {
    return LodgeUpgrades.hasUpgrade(owned, 'passe_partout') ? 1 : 2;
  }

  /** Achat possible : argent suffisant, niveau d'immeuble atteint, pas déjà installé. */
  static canBuy(upgrade: { cost: number; minLevel: number }, money: number, buildingLevel: number, owned: string[]): boolean {
    return money >= upgrade.cost && buildingLevel >= upgrade.minLevel && !owned.includes((upgrade as LodgeUpgradeData).id);
  }
}
