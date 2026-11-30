import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { LifeRules } from '../core/LifeRules';
import { callBridge } from '../ui/UiBridge';
import type { Building } from '../world/Building';
import { QuestSystem } from './QuestSystem';
import { sfx } from '../audio';

/**
 * Économie : charges quotidiennes, loyers par appartement loué (retenus si confiance <= -1),
 * et crédit bancaire (30 empruntés, remboursés 3/jour).
 */
export class EconomySystem {
  constructor(private building: Building, private quests: QuestSystem) {}

  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    let rent = 0;
    const withheld: string[] = [];
    for (const apt of this.building.apartments) {
      if (!apt.resident) continue;
      const status = gm.getApartmentStatus(apt.index);
      const trust = gm.getTrust(apt.resident.id);
      // Loyer selon richesse + carrière (simulateur de vie) : chômage = 0 -> loyer impayé.
      const base = LifeRules.rentForResident(apt.resident, gm.getResidentLife(apt.resident.id));
      rent += GameRules.rentFor(status, trust, base);
      if (status !== 'vacant' && (trust <= -1 || base === 0)) withheld.push(apt.resident.id);
    }
    const loanRepay = GameRules.loanRepayToday(gm.loan);
    if (gm.loan && loanRepay > 0) {
      gm.loan.remaining -= loanRepay;
      if (gm.loan.remaining <= 0) {
        gm.loan = null;
        callBridge('toast', '\ud83d\udcb0 Crédit remboursé. Liberté !');
      }
    }
    const dm = rent - CONFIG.dailyUpkeep - loanRepay;
    if (dm !== 0) {
      gm.applyDeltas(dm, 0);
      if (dm > 0) callBridge('floatText', '+' + dm + ' \ud83d\udcb0 (loyers - charges' + (loanRepay ? ' - crédit' : '') + ')', 'pos');
      else callBridge('floatText', dm + ' \ud83d\udcb0 (charges/loyers)', 'neg');
    }
    for (const resId of withheld) {
      const apt = this.building.apartmentOfResident(resId);
      if (apt && !this.quests.queue.some((p) => p.apartment === apt)) {
        this.quests.spawnSpecial('loyer_impaye', apt, resId);
        callBridge('toast', '\u26a0\ufe0f ' + (apt.resident?.name ?? 'Un voisin') + ' retient son loyer !');
      }
    }
    gm.save();
  }

  takeLoan(): boolean {
    const gm = GameManager.instance;
    if (gm.loan) {
      callBridge('toast', 'Crédit déjà en cours.');
      return false;
    }
    if (gm.money < 0) return false;
    gm.loan = { remaining: CONFIG.loanAmount, perDay: CONFIG.loanDailyRepay };
    gm.applyDeltas(CONFIG.loanAmount, 0);
    callBridge('toast', '\ud83d\udcb0 Crédit de ' + CONFIG.loanAmount + ' : remboursé ' + CONFIG.loanDailyRepay + '/jour pendant ' + CONFIG.loanDays + ' jours.');
    sfx.tap();
    gm.save();
    return true;
  }
}
