import * as THREE from 'three';
import { GameManager } from '../core/GameManager';
import { UI } from '../ui/UI';
import { CameraController } from '../utils/CameraController';
import { QuestSystem } from './QuestSystem';
import { sfx, haptic } from '../audio';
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
    const resId = this.current.apartment?.resident?.id;
    if (resId) gm.adjustTrust(resId, ok ? 2 : -1);
    const ui = UI.instance;
    if (ok && c) {
      sfx.win();
      haptic(30);
      ui.flash('rgba(90, 230, 120, 0.35)');
      ui.floatText('+' + c.money + ' 💰  +' + c.reputation + ' ⭐', 'pos');
      ui.toast(c.success);
      this.current.apartment?.residentObj?.setMood('happy');
    } else {
      sfx.error();
      haptic([60, 40, 60]);
      ui.flash('rgba(230, 60, 60, 0.35)');
      ui.floatText('-5 ⭐  +5 👁', 'neg');
      ui.toast(c ? c.fail : 'Erreur de cas.');
      this.current.apartment?.residentObj?.setMood('angry');
    }
    ui.hideInvestigation();
    this.camera.resetZoom();
    this.quests.finish(this.current);
    this.current = null;
  }
}
