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
  detective: 'enquete',
  nettoyage: 'bricolage'
};

const KIND_LABEL: Record<SpecialistKind, string> = {
  plombier: 'Plombier',
  serrurier: 'Serrurier',
  detective: 'Détective privé',
  nettoyage: 'Société de nettoyage'
};

/** Coût de l'appel : la société de nettoyage coûte bien plus cher qu'un spécialiste. */
const KIND_COST: Record<SpecialistKind, number> = {
  plombier: CONFIG.specialistCost,
  serrurier: CONFIG.specialistCost,
  detective: CONFIG.specialistCost,
  nettoyage: CONFIG.cleaningCompanyCost
};

/**
 * Appeler un spécialiste depuis le téléphone : payant, intervention planifiée dans 1 à 4 jours.
 * À l'arrivée, il résout automatiquement la quête la plus urgente de son domaine.
 * Cas particulier `nettoyage` (société de nettoyage, chère) : à l'arrivée, elle restaure
 * toutes les parties communes (+CONFIG.cleaningCompanyRestore) au lieu d'une quête.
 */
export class SpecialistSystem {
  constructor(private quests: QuestSystem) {}

  call(kind: SpecialistKind): boolean {
    const gm = GameManager.instance;
    const cost = KIND_COST[kind];
    if (gm.money < cost) {
      callBridge('toast', 'Fonds insuffisants (' + cost + ' \ud83d\udcb0 requis).');
      sfx.error();
      return false;
    }
    const delay = GameRules.randDays(CONFIG.specialistMinDelay, CONFIG.specialistMaxDelay);
    gm.applyDeltas(-cost, 0);
    gm.specialists.push({ kind, arrivalDay: gm.day + delay });
    callBridge('floatText', '-' + cost + ' \ud83d\udcb0', 'neg');
    callBridge('toast', KIND_LABEL[kind] + ' appelée : intervention dans ' + delay + ' jour' + (delay > 1 ? 's' : '') + '.');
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
      if (s.kind === 'nettoyage') {
        for (const id of Object.keys(gm.commonAreas)) {
          gm.commonAreas[id] = GameRules.clamp(gm.commonAreas[id] + CONFIG.cleaningCompanyRestore);
        }
        callBridge('toast', '\ud83c\udfe2 Société de nettoyage passée : +' + CONFIG.cleaningCompanyRestore + ' \ud83e\uddf9 partout dans l\u2019immeuble.');
        gm.emit('common');
        sfx.win();
        continue;
      }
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
