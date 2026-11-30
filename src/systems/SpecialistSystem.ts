import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { callBridge } from '../ui/UiBridge';
import { QuestSystem } from './QuestSystem';
import { sfx, haptic } from '../audio';
import type { SpecialistKind, XpTrack } from '../core/types';

const KIND_TRACK: Record<SpecialistKind, XpTrack> = {
  plombier: 'bricolage',
  serrurier: 'bricolage',
  detective: 'enquete'
};

const KIND_LABEL: Record<SpecialistKind, string> = {
  plombier: 'Plombier',
  serrurier: 'Serrurier',
  detective: 'Détective privé'
};

/**
 * Appeler un spécialiste depuis le téléphone : payant, intervention planifiée dans 1 à 4 jours.
 * À l'arrivée, il résout automatiquement la quête la plus urgente de son domaine.
 */
export class SpecialistSystem {
  constructor(private quests: QuestSystem) {}

  call(kind: SpecialistKind): boolean {
    const gm = GameManager.instance;
    if (gm.money < CONFIG.specialistCost) {
      callBridge('toast', 'Fonds insuffisants (' + CONFIG.specialistCost + ' \ud83d\udcb0 requis).');
      sfx.error();
      return false;
    }
    const delay = GameRules.randDays(CONFIG.specialistMinDelay, CONFIG.specialistMaxDelay);
    gm.applyDeltas(-CONFIG.specialistCost, 0);
    gm.specialists.push({ kind, arrivalDay: gm.day + delay });
    callBridge('floatText', '-' + CONFIG.specialistCost + ' \ud83d\udcb0', 'neg');
    callBridge('toast', KIND_LABEL[kind] + ' appelé : intervention dans ' + delay + ' jour' + (delay > 1 ? 's' : '') + '.');
    sfx.tap();
    haptic(10);
    gm.save();
    return true;
  }

  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const due = gm.specialists.filter((s) => s.arrivalDay <= gm.day);
    if (!due.length) return;
    gm.specialists = gm.specialists.filter((s) => s.arrivalDay > gm.day);
    for (const s of due) {
      const track = KIND_TRACK[s.kind];
      const candidates = this.quests.queue
        .filter((p) => (p.data.xpTrack ?? 'bricolage') === track && !p.data.mystery)
        .sort((a, b) => (b.data.urgence ?? 1) - (a.data.urgence ?? 1));
      const target = candidates[0];
      if (target) {
        const best = [...target.data.choices].sort((a, b) => b.reputation + b.money - (a.reputation + a.money))[0];
        callBridge('toast', '\ud83d\udd27 ' + KIND_LABEL[s.kind] + ' est passé : « ' + target.data.title + ' » réglé (' + best.label + ').');
        this.quests.resolveChoice(target, best);
      } else {
        callBridge('toast', '\ud83d\udd27 ' + KIND_LABEL[s.kind] + ' est passé... aucune doléance à traiter.');
      }
      sfx.win();
    }
    gm.save();
  }
}
