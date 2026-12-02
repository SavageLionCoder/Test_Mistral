import { GameManager } from '../core/GameManager';
import type { Building } from '../world/Building';
import { QuestSystem } from './QuestSystem';

export class IncidentSystem {
  constructor(private building: Building, private quests: QuestSystem) {}

  update(dt: number): void {
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    for (const apt of this.building.apartments) {
      if (!apt.activeQuest) continue;
      // Quête planifiée dans le calendrier : travaux pris en compte -> plus de compte à rebours ni d'escalade.
      if (gm.schedule.some((e) => e.questId === apt.activeQuest!.id)) continue;
      const urgence = apt.activeQuest.urgence ?? 1;
      apt.tickCriticality(dt * gm.escalationFactor * urgence);
      if (apt.criticality >= 1) this.quests.escalate(apt);
    }
    for (const p of [...(this.quests.queue ?? [])]) {
      if (p.apartment !== null) continue;
      if (gm.schedule.some((e) => e.questId === p.data.id)) continue;
      const urgence = p.data.urgence ?? 1;
      p.criticality = Math.min(1, (p.criticality ?? 0) + (dt * gm.escalationFactor * urgence) / 55);
      if (p.criticality >= 1) this.quests.escalateCommon(p);
    }
  }
}
