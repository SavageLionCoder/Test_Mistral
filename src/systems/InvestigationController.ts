import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { CONFIG } from '../core/GameConfig';
import { callBridge } from '../ui/UiBridge';
import { CameraController } from '../utils/CameraController';
import { QuestSystem } from './QuestSystem';
import { sfx, haptic } from '../audio';
import type { PendingQuest } from './QuestSystem';

export class InvestigationController {
  static instance: InvestigationController;
  private current: PendingQuest | null = null;
  private suspectMap: number[] = [];

  constructor(private camera: CameraController, private quests: QuestSystem) {
    InvestigationController.instance = this;
  }

  begin(p: PendingQuest): void {
    this.current = p;
    const gm = GameManager.instance;
    const c = gm.cases.find((x) => x.id === p.data.caseId) ?? null;
    let labels = c?.suspects ?? [];
    this.suspectMap = labels.map((_, i) => i);
    // Chantier 05 — Enquêteur niv. 2 : un faux suspect est écarté d'office par le flair.
    if (c && gm.skillLevel('enquete') >= 2 && labels.length > 2) {
      const wrongs = labels.map((l, i) => ({ l, i })).filter((x) => x.i !== c.correct);
      const dropped = wrongs[0];
      if (dropped) {
        labels = labels.filter((_, i) => i !== dropped.i);
        this.suspectMap = labels.map((l, i) => (l === dropped.l ? i : i));
        callBridge('toast', dropped.l + ' : écarté par votre flair (Enquêteur niv. 2).');
      }
    }
    // Chantier 05 — Enquêteur niv. 3 : un indice du dossier est révélé gratuitement.
    if (c && gm.skillLevel('enquete') >= 3 && c.clue && !gm.clues.some((x) => x.startsWith(c.clue!))) {
      gm.addClue(c.clue);
      callBridge('toast', 'Pied léger, œil de lynx : un indice s' + String.fromCharCode(8217) + 'offre à vous (' + c.clue + ').');
    }
    if (c && GameRules.liesWhen(gm.reputation)) {
      const decoy = 'Un voisin au témoignage douteux';
      const at = Math.floor(Math.random() * (labels.length + 1));
      labels = [...labels.slice(0, at), decoy, ...labels.slice(at)];
      this.suspectMap = labels.map((l, i) => (l === decoy ? -1 : i < at ? i : i - 1));
    }
    callBridge('showInvestigation', p, c, labels);
    const pos = p.apartment ? p.apartment.group.position : { x: 0, y: 0, z: 0 };
    this.camera.zoomTo({ x: pos.x, y: pos.y + 0.4, z: 12 }, 2.4);
  }

  cancel(): void {
    if (!this.current) return;
    callBridge('hideInvestigation');
    this.camera.resetZoom();
    GameManager.instance.setPaused(false);
    this.current = null;
  }

  resolve(displayIndex: number): void {
    if (!this.current) return;
    const gm = GameManager.instance;
    const c = gm.cases.find((x) => x.id === this.current!.data.caseId);
    const realIndex = this.suspectMap[displayIndex] ?? -1;
    const pickedCorrect = !!c && realIndex === c.correct;
    let chance = GameRules.accusationSuccessChance(gm.clues.length);
    if (gm.skillLevel('enquete') >= 1) chance += 0.15;
    const convinced = pickedCorrect && Math.random() < Math.min(0.98, chance);
    const ok = convinced;
    const rewardMul = gm.skillLevel('enquete') >= 2 ? 1.5 : 1;
    const dm = ok && c ? Math.round(c.money * rewardMul) : CONFIG.investigationFailMoney;
    const dr = ok && c ? Math.round(c.reputation * rewardMul) : CONFIG.investigationFailReputation;
    gm.lastMysteryDay = gm.day;
    gm.applyDeltas(dm, dr);
    gm.questsResolved++;
    gm.resolvedToday++;
    if (ok) gm.investigationsResolved++;
    else gm.investigationFailures++;
    const resId = this.current.apartment?.resident?.id;
    if (resId) gm.adjustTrust(resId, ok ? 2 : -1);
    if (resId) gm.adjustMorale(resId, ok ? CONFIG.moraleInvestigationGood : -CONFIG.moraleInvestigationBad);
    if (this.current.data.xpTrack) gm.addXp(this.current.data.xpTrack, ok ? 3 : 1);
    if (ok && c) {
      sfx.win();
      haptic(30);
      callBridge('flash', 'rgba(90, 230, 120, 0.35)');
      callBridge('floatText', '+' + dm + ' F  +' + dr + ' rép.', 'pos');
      callBridge('toast', c.success);
      this.current.apartment?.residentObj?.setMood('happy');
      const resName = (id: string) => gm.residents.find((r) => r.id === id)?.name ?? id;
      if (c.clue) {
        const who = c.cluePointsTo?.length
          ? ' (pointe vers ' + c.cluePointsTo.map(resName).join(' & ') + ', disculpe ' + (c.clueExonerates ? resName(c.clueExonerates) : '?') + ')'
          : '';
        gm.addClue(c.clue + who);
      }
    } else {
      sfx.error();
      haptic([60, 40, 60]);
      callBridge('flash', 'rgba(230, 60, 60, 0.35)');
      callBridge('floatText', dr + ' rép.', 'neg');
      callBridge('toast', pickedCorrect ? 'L\u2019accusation n\u2019a pas convaincu le conseil (pas assez d\u2019indices).' : c ? c.fail : 'Erreur de cas.');
      this.current.apartment?.residentObj?.setMood('angry');
    }
    callBridge('hideInvestigation');
    this.camera.resetZoom();
    this.quests.finish(this.current);
    this.current = null;
  }
}
