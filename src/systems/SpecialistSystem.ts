import { CONFIG, SPECIALIST_KIND_META } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { LodgeUpgrades } from '../core/LodgeUpgrades';
import { callBridge } from '../ui/UiBridge';
import { QuestSystem } from './QuestSystem';
import type { PendingQuest } from './QuestSystem';
import { sfx, haptic } from '../audio';
import { LivePulseSystem, promoDiscount } from './LivePulseSystem';
import type { SpecialistKind, SpecialistSave, SpecialistTier } from '../core/types';

/**
 * Appeler un spécialiste depuis le téléphone : payant, le prix fixe le délai
 * (urgence = dans la journée, standard = J+1/J+2, éco = J+3/J+4).
 * On peut lier l'appel à une quête précise ; à l'arrivée, le spécialiste traite
 * la quête liée si elle est toujours en attente, sinon la plus urgente de son domaine.
 */
export class SpecialistSystem {
  /** Hook : restaure la propreté de l'immeuble quand une société de nettoyage passe. */
  cleanBonus: ((n: number) => void) | null = null;

  constructor(private quests: QuestSystem) {}

  call(kind: SpecialistKind, tier: SpecialistTier = 'standard', questId?: string): boolean {
    const gm = GameManager.instance;
    const meta = SPECIALIST_KIND_META[kind];
    const alreadyPlanned = gm.specialists.some(
      (s) => s.kind === kind && (!questId || !s.questId || s.questId === questId)
    );
    if (alreadyPlanned) {
      callBridge('toast', meta.label + ' est déjà programmé.');
      sfx.error();
      return false;
    }
    let cost = kind === 'nettoyage' ? CONFIG.cleaningCompanyCost : GameRules.specialistTierCost(tier);
    cost = Math.ceil(cost * LodgeUpgrades.specialistDiscountFactor(gm.lodgeUpgrades));
    // Chantier 05 — bon de devis négocié : -30 % sur le prochain spécialiste (une fois).
    const hasVoucher = kind !== 'nettoyage' && gm.specialistDiscountUntilDay >= gm.day && gm.specialistDiscountUntilDay > 0;
    if (hasVoucher) cost = Math.ceil(cost * 0.7);
    // Chantier 16 — tournée artisan flash : -30 % pendant 2h in-game sur le métier promu.
    const promo = LivePulseSystem.instance?.activePromo(kind, gm.day, gm.hourNow) ?? null;
    if (promo) cost = Math.ceil(cost * promoDiscount(promo, kind, gm.day, gm.hourNow));
    if (gm.money < cost) {
      callBridge('toast', 'Fonds insuffisants (' + cost + ' F requis).');
      sfx.error();
      return false;
    }
    const baseDelay = GameRules.specialistDelay(tier);
    // Chantier 08 — standard en laiton : -1j de délai (jamais sur l'intervention immédiate).
    const delay = baseDelay === 0 ? 0 : Math.max(1, baseDelay + LodgeUpgrades.specialistDelayBonus(gm.lodgeUpgrades));
    gm.applyDeltas(-cost, 0);
    if (hasVoucher) {
      gm.specialistDiscountUntilDay = 0;
      callBridge('toast', 'Devis négocié appliqué : -30 % sur ' + meta.label + '.');
    }
    callBridge('floatText', '-' + cost + ' F', 'neg');
    if (delay === 0) {
      callBridge('toast', meta.label + ' intervient aujourd’hui' + (questId ? ' pour « ' + (gm.questById(questId)?.title ?? questId) + ' »' : '') + '.');
      this.intervene({ kind, arrivalDay: gm.day, tier, questId });
    } else {
      gm.specialists.push({ kind, arrivalDay: gm.day + delay, tier, questId });
      callBridge('toast', meta.label + ' appelé : intervention J' + (gm.day + delay) + ' (dans ' + delay + ' jour' + (delay > 1 ? 's' : '') + ').');
    }
    sfx.tap();
    haptic(10);
    gm.save();
    return true;
  }

  /** Planning des interventions sur les CONFIG.planningDays prochains jours. */
  planning(): { day: number; items: SpecialistSave[] }[] {
    const gm = GameManager.instance;
    return GameRules.specialistPlanning(gm.specialists, gm.day, CONFIG.planningDays);
  }

  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const due = gm.specialists.filter((s) => s.arrivalDay <= gm.day);
    if (!due.length) return;
    gm.specialists = gm.specialists.filter((s) => s.arrivalDay > gm.day);
    for (const s of due) {
      if (s.kind === 'nettoyage') {
        for (const id of Object.keys(gm.commonAreas)) {
          gm.commonAreas[id] = GameRules.clamp(gm.commonAreas[id] + CONFIG.cleaningCompanyRestore);
        }
        this.cleanBonus?.(CONFIG.cleanPerCleaning);
        callBridge('toast', 'Société de nettoyage passée : +' + CONFIG.cleaningCompanyRestore + ' entretien partout, propreté +' + CONFIG.cleanPerCleaning + '.');
        gm.emit('common');
        sfx.win();
        continue;
      }
      this.intervene(s);
    }
    sfx.win();
    gm.save();
  }

  /** Intervention : résout TOUTES les quêtes en attente de ce type d'artisan (et libère leurs créneaux planifiés). */
  private intervene(s: SpecialistSave): void {
    const gm = GameManager.instance;
    const meta = SPECIALIST_KIND_META[s.kind];
    const linked = s.questId ? this.quests.queue.find((p) => p.data.id === s.questId) : undefined;
    if (linked?.data.mystery) {
      callBridge('toast', meta.icon + ' ' + meta.label + ' lance l’enquête « ' + linked.data.title + ' ».');
      this.quests.startInvestigation(linked);
      return;
    }
    const targets = this.quests.queue.filter((p) => p.data.specialist === s.kind && !p.data.mystery);
    if (!targets.length) {
      callBridge('toast', meta.icon + ' ' + meta.label + ' est passé… aucune doléance de son domaine à traiter.');
      return;
    }
    for (const t of targets) {
      const best = GameRules.bestChoice(t.data.choices);
      const delayed = GameRules.daysDelayed(t.receivedDay ?? gm.day, s.arrivalDay);
      callBridge(
        'toast',
        meta.icon + ' ' + meta.label + ' a réglé « ' + t.data.title + ' » (' + best.label + ')' +
          (delayed > 0 ? ' — retard ' + delayed + ' j' : '') + '. Créneaux libérés.'
      );
      this.quests.resolveChoice(t, best, { daysDelayed: delayed, skipHours: true });
    }
  }
}
