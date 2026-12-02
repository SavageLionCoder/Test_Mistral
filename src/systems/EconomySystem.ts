import { CONFIG } from '../core/GameConfig';
import { BalanceRules } from '../core/BalanceRules';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { LifeRules } from '../core/LifeRules';
import { LodgeUpgrades } from '../core/LodgeUpgrades';
import { ScenarioRules } from '../core/ScenarioRules';
import { StandingRules } from '../core/StandingRules';
import { callBridge } from '../ui/UiBridge';
import type { Building } from '../world/Building';
import { QuestSystem } from './QuestSystem';
import { sfx } from '../audio';

/**
 * Économie : charges quotidiennes, loyers par appartement loué (retenus si confiance <= -1),
 * prime de journée parfaite, et crédit bancaire (30 empruntés, remboursés 3/jour).
 */
export class EconomySystem {
  constructor(private building: Building, private quests: QuestSystem) {}

  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    // Chantier 18 — standing : palier du jour, insalubrité, prix de façade (avant les loyers).
    const areas = Object.values(gm.commonAreas);
    const avgAreas = areas.length ? areas.reduce((a, b) => a + b, 0) / areas.length : 100;
    const standingTierNow = StandingRules.standingTier(
      StandingRules.standingScore(gm.buildingLevel, avgAreas, gm.council.owned.length)
    );
    const wasInsalubrite = gm.insalubriteActive;
    StandingRules.updateInsalubrite(gm, avgAreas);
    StandingRules.updateFacadePrize(gm, avgAreas, gm.day);
    if (!wasInsalubrite && gm.insalubriteActive) {
      gm.applyDeltas(-10, 0);
      callBridge('toast', 'ARRÊTÉ D’INSALUBRITÉ : loyers réduits de 30 % et amende de 10 F !');
      callBridge('floatText', '-10 F (amende)', 'neg');
    } else if (wasInsalubrite && !gm.insalubriteActive) {
      callBridge('toast', 'Arrêté d’insalubrité levé : les loyers reprennent leur cours.');
    }
    if (gm.facadePrizeUntilDay === gm.day + 2 && gm.lastFacadePrizeDay === gm.day) {
      gm.applyDeltas(15, 5);
      callBridge('toast', 'PRIX DE LA PLUS BELLE FAÇADE : la mairie récompense l’immeuble (+15 F, +5 rép., escalade -25 % pendant 3 jours) !');
      sfx.success();
    }
    if (gm.day <= gm.facadePrizeUntilDay) gm.escalationFactor *= 0.75;
    let rent = 0;
    const withheld: string[] = [];
    for (const apt of this.building.apartments) {
      if (!apt.resident) continue;
      const status = gm.getApartmentStatus(apt.index);
      if (status === 'locked') continue;
      const trust = gm.getTrust(apt.resident.id);
      // Loyer selon richesse + carrière (simulateur de vie) : chômage = 0 -> loyer impayé.
      const base = LifeRules.rentForResident(apt.resident, gm.getResidentLife(apt.resident.id));
      let aptRent = GameRules.rentFor(status, trust, base) + ScenarioRules.rentDelta(gm.scenarioId);
      // Chantier 18 — standing : modificateur par appartement (-1 à +2) puis arrêté d'insalubrité (-30 %).
      aptRent += StandingRules.rentModifierPerApartment(standingTierNow);
      if (gm.insalubriteActive) aptRent = Math.ceil(aptRent * 0.7);
      rent += aptRent > 0 ? StandingRules.minApartmentRent(aptRent, standingTierNow) : aptRent;
      if (status !== 'vacant' && (trust <= -1 || base === 0)) withheld.push(apt.resident.id);
    }
    const loanRepay = GameRules.loanRepayToday(gm.loan);
    if (gm.loan && loanRepay > 0) {
      gm.loan.remaining -= loanRepay;
      if (gm.loan.remaining <= 0) {
        gm.loan = null;
        callBridge('toast', 'Crédit remboursé. Liberté !');
      }
    }
    const extraFloors = Math.max(0, GameRules.unlockedFloorCount(gm.buildingLevel, gm.building?.floors ?? 4) - 1);
    const upkeep = CONFIG.dailyUpkeep + extraFloors * CONFIG.upkeepPerExtraFloor + ScenarioRules.upkeepDelta(gm.scenarioId);
    // Chantier 08 — boîtes aux lettres sécurisées : frais de gardiennage quotidiens.
    const guardIncome = LodgeUpgrades.dailyPassiveIncome(gm.lodgeUpgrades);
    if (guardIncome > 0) rent += guardIncome;
    const dm = rent - upkeep - loanRepay;
    if (dm !== 0) {
      gm.applyDeltas(dm, 0);
      if (dm > 0) callBridge('floatText', '+' + dm + ' F (loyers - charges' + (loanRepay ? ' - crédit' : '') + ')', 'pos');
      else callBridge('floatText', dm + ' F (charges/loyers)', 'neg');
    }
    const perfect = BalanceRules.perfectDayBonus(gm.resolvedToday, gm.refusedToday, gm.escalatedToday);
    gm.resolvedToday = 0;
    gm.refusedToday = 0;
    gm.escalatedToday = 0;
    if (perfect && !gm.gameOver) {
      gm.applyDeltas(perfect.money, perfect.reputation);
      callBridge('floatText', '+' + perfect.money + ' F  +' + perfect.reputation + ' rép. (journée parfaite)', 'pos');
      callBridge('toast', 'Journée parfaite ! Prime de la résidence (+' + perfect.money + ' F, +' + perfect.reputation + ' rép.).');
    }
    for (const resId of withheld) {
      const apt = this.building.apartmentOfResident(resId);
      if (apt && !this.quests.queue.some((p) => p.apartment === apt)) {
        this.quests.spawnSpecial('loyer_impaye', apt, resId);
        callBridge('toast', (apt.resident?.name ?? 'Un voisin') + ' retient son loyer !');
      }
    }
    gm.save();
  }

  /**
   * Chantier 10 — flux net quotidien prévisionnel (loyers + passifs de loge − charges − crédit).
   * Pur : aucune mutation d'état, sert au HUD (.trend de #g-money).
   */
  dailyNetFlux(): number {
    const gm = GameManager.instance;
    let rent = 0;
    for (const apt of this.building.apartments) {
      if (!apt.resident) continue;
      const status = gm.getApartmentStatus(apt.index);
      if (status === 'locked') continue;
      const trust = gm.getTrust(apt.resident.id);
      rent += GameRules.rentFor(status, trust, LifeRules.rentForResident(apt.resident, gm.getResidentLife(apt.resident.id))) + ScenarioRules.rentDelta(gm.scenarioId);
    }
    rent += LodgeUpgrades.dailyPassiveIncome(gm.lodgeUpgrades);
    const extraFloors = Math.max(0, GameRules.unlockedFloorCount(gm.buildingLevel, gm.building?.floors ?? 4) - 1);
    const upkeep = CONFIG.dailyUpkeep + extraFloors * CONFIG.upkeepPerExtraFloor + ScenarioRules.upkeepDelta(gm.scenarioId);
    return rent - upkeep - GameRules.loanRepayToday(gm.loan);
  }

  takeLoan(): boolean {
    const gm = GameManager.instance;
    if (gm.loan) {
      callBridge('toast', 'Cr\u00e9dit d\u00e9j\u00e0 en cours.');
      return false;
    }
    if (gm.money < 0) return false;
    gm.loan = { remaining: CONFIG.loanAmount, perDay: CONFIG.loanDailyRepay };
    gm.applyDeltas(CONFIG.loanAmount, 0);
    callBridge('toast', 'Cr\u00e9dit de ' + CONFIG.loanAmount + ' F : rembours\u00e9 ' + CONFIG.loanDailyRepay + ' F/jour pendant ' + CONFIG.loanDays + ' jours.');
    sfx.tap();
    gm.save();
    return true;
  }
}
