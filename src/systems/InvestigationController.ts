import * as THREE from 'three';
import { GameManager } from '../core/GameManager';
import { UI } from '../ui/UI';
import { CameraController } from '../utils/CameraController';
import { QuestSystem } from './QuestSystem';
import type { PendingQuest } from './QuestSystem';

export class InvestigationController {
  static instance: InvestigationController;
  private current: PendingQuest | null = null;

  constructor(private camera: CameraController, private quests: QuestSystem) {
    InvestigationController.instance = this;
  }

  begin(p: PendingQuest): void {
    this.current = p;
    const gm = GameManager.instance;
    const c = gm.cases.find((x) => x.id === p.data.caseId) ?? null;
    UI.instance.showInvestigation(p, c);
    const pos = p.apartment ? p.apartment.group.position : new THREE.Vector3();
    this.camera.zoomTo(new THREE.Vector3(pos.x, pos.y + 0.4, 12), 2.4);
  }

  resolve(suspectIndex: number): void {
    if (!this.current) return;
    const gm = GameManager.instance;
    const c = gm.cases.find((x) => x.id === this.current!.data.caseId);
    const ok = !!c && suspectIndex === c.correct;
    const dm = ok && c ? c.money : -5;
    const dr = ok && c ? c.reputation : -5;
    const ds = ok && c ? c.suspicion : 5;
    gm.applyDeltas(dm, dr, ds);
    gm.questsResolved++;
    UI.instance.toast(ok && c ? c.success : c ? c.fail : 'Erreur de cas.');
    UI.instance.hideInvestigation();
    this.camera.resetZoom();
    this.quests.finish(this.current);
    this.current = null;
  }
}
