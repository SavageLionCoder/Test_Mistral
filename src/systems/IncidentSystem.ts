import { GameManager } from '../core/GameManager';
import { criticalityAt, isExpired } from '../core/DeadlineRules';
import type { Building } from '../world/Building';
import { QuestSystem } from './QuestSystem';

export class IncidentSystem {
  constructor(private building: Building, private quests: QuestSystem) {}

  update(dt: number): void {
    const gm = GameManager.instance;
    // Pause en lecture : le joueur peut lire une fiche sans voir une bulle exploser.
    if (gm.paused || gm.gameOver || gm.readingModal) return;
    const nowDay = gm.day;
    const nowHour = this.quests.hourNow ?? 12;
    for (const apt of this.building.apartments) {
      if (!apt.activeQuest) continue;
      // Quête planifiée dans le calendrier : travaux pris en compte -> plus de compte à rebours ni d'escalade.
      if (gm.schedule.some((e) => e.questId === apt.activeQuest!.id)) continue;
      const p = this.quests.queue?.find((x) => x.apartment === apt && x.data.id === apt.activeQuest!.id);
      const ratio = p ? criticalityAt(p, nowDay, nowHour) : null;
      if (p && ratio !== null) {
        // Échéance lisible : criticality = temps écoulé / durée totale avant deadline.
        apt.criticality = ratio;
        if (isExpired(p, nowDay, nowHour)) this.quests.escalate(apt);
      } else {
        const urgence = apt.activeQuest.urgence ?? 1;
        apt.tickCriticality(dt * gm.escalationFactor * urgence);
        if (apt.criticality >= 1) this.quests.escalate(apt);
      }
    }
    for (const p of [...(this.quests.queue ?? [])]) {
      if (p.apartment !== null) continue;
      if (gm.schedule.some((e) => e.questId === p.data.id)) continue;
      const ratio = criticalityAt(p, nowDay, nowHour);
      if (ratio !== null) {
        p.criticality = ratio;
        if (isExpired(p, nowDay, nowHour)) this.quests.escalateCommon(p);
      } else {
        const urgence = p.data.urgence ?? 1;
        p.criticality = Math.min(1, (p.criticality ?? 0) + (dt * gm.escalationFactor * urgence) / 55);
        if (p.criticality >= 1) this.quests.escalateCommon(p);
      }
    }
  }
}
