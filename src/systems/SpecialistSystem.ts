import { CONFIG, SPECIALIST_KIND_META } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { callBridge } from '../ui/UiBridge';
import { QuestSystem } from './QuestSystem';
import type { PendingQuest } from './QuestSystem';
import { sfx, haptic } from '../audio';
import type { SpecialistKind, SpecialistSave, SpecialistTier, XpTrack } from '../core/types';

const KIND_TRACK: Record<SpecialistKind, XpTrack> = {
  plombier: 'bricolage',
  serrurier: 'bricolage',
  detective: 'enquete',
  nettoyage: 'bricolage'
};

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
    const cost = kind === 'nettoyage' ? CONFIG.cleaningCompanyCost : GameRules.specialistTierCost(tier);
    if (gm.money < cost) {
      callBridge('toast', 'Fonds insuffisants (' + cost + ' \ud83d\udcb0 requis).');
      sfx.error();
      return false;
    }
    const delay = GameRules.specialistDelay(tier);
    const meta = SPECIALIST_KIND_META[kind];
    gm.applyDeltas(-cost, 0);
    callBridge('floatText', '-' + cost + ' \ud83d\udcb0', 'neg');
    if (delay === 0) {
      callBridge('toast', meta.icon + ' ' + meta.label + ' intervient aujourd’hui' + (questId ? ' pour « ' + (gm.questById(questId)?.title ?? questId) + ' »' : '') + '.');
      this.intervene({ kind, arrivalDay: gm.day, tier, questId });
    } else {
      gm.specialists.push({ kind, arrivalDay: gm.day + delay, tier, questId });
      callBridge('toast', meta.icon + ' ' + meta.label + ' appelé : intervention J' + (gm.day + delay) + ' (dans ' + delay + ' jour' + (delay > 1 ? 's' : '') + ').');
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
        callBridge('toast', '🏢 Société de nettoyage passée : +' + CONFIG.cleaningCompanyRestore + ' 🧹 partout, propreté +' + CONFIG.cleanPerCleaning + '.');
        gm.emit('common');
        sfx.win();
        continue;
      }
      this.intervene(s);
    }
    sfx.win();
    gm.save();
  }

  /** Intervention : quête liée d'abord (enquête si mystère), sinon la plus urgente du domaine. */
  private intervene(s: SpecialistSave): void {
    const meta = SPECIALIST_KIND_META[s.kind];
    const track = KIND_TRACK[s.kind];
    let target: PendingQuest | undefined;
    if (s.questId) target = this.quests.queue.find((p) => p.data.id === s.questId);
    if (target?.data.mystery) {
      callBridge('toast', meta.icon + ' ' + meta.label + ' lance l’enquête « ' + target.data.title + ' ».');
      this.quests.startInvestigation(target);
      return;
    }
    if (!target) {
      const candidates = this.quests.queue
        .filter((p) => (p.data.xpTrack ?? 'bricolage') === track && !p.data.mystery)
        .sort((a, b) => (b.data.urgence ?? 1) - (a.data.urgence ?? 1));
      target = candidates[0];
    }
    if (target) {
      const best = [...target.data.choices].sort((a, b) => b.reputation + b.money - (a.reputation + a.money))[0];
      callBridge('toast', meta.icon + ' ' + meta.label + ' est passé : « ' + target.data.title + ' » réglé (' + best.label + ').');
      this.quests.resolveChoice(target, best);
    } else {
      callBridge('toast', meta.icon + ' ' + meta.label + ' est passé... aucune doléance à traiter.');
    }
  }
}
