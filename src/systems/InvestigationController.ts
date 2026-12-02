import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { CONFIG } from '../core/GameConfig';
import { callBridge } from '../ui/UiBridge';
import { CameraController } from '../utils/CameraController';
import { QuestSystem } from './QuestSystem';
import { sfx, haptic } from '../audio';
import type { PendingQuest } from './QuestSystem';
import { buildCase, finalMysteryReady, type CaseApt } from '../core/CaseGenerator';
import type { Building } from '../world/Building';
import type { CaseData } from '../core/types';

export class InvestigationController {
  static instance: InvestigationController;
  private current: PendingQuest | null = null;
  private suspectMap: number[] = [];

  private caseData: CaseData | null = null;
  private finalMode = false;

  constructor(private camera: CameraController, private quests: QuestSystem, private building?: Building) {
    InvestigationController.instance = this;
  }

  begin(p: PendingQuest): void {
    this.current = p;
    const gm = GameManager.instance;
    const base = gm.cases.find((x) => x.id === p.data.caseId) ?? null;
    // Chantier 15 — affaire dynamique : suspects/indices tirés des résidents réellement présents.
    const c = base?.dynamic && this.building
      ? buildCase(base, this.building.apartments as unknown as CaseApt[], gm, Math.random, p.apartment?.resident ?? null)
      : base;
    this.caseData = c;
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
    const c = this.caseData;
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
      // Chantier 15 — récompense d'étage : +1 confiance à tous les habitants de l'étage de la victime.
      const victimFloor = this.finalMode ? null : this.current!.apartment?.floor;
      if (victimFloor !== null && victimFloor !== undefined && this.building) {
        const floorMates = this.building.apartments.filter((a) => a.floor === victimFloor && a.resident);
        for (const a of floorMates) gm.adjustTrust(a.resident!.id, 1);
        if (floorMates.length) callBridge('toast', 'L’étage ' + (victimFloor + 1) + ' respire : +1 confiance pour ses habitants.');
      }
      if (this.finalMode) {
        gm.finalMysterySolved = true;
        callBridge('toast', '« Maître Détective des Lilas » : le Mystère des Lilas est résolu !');
      }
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
    if (!this.finalMode) this.quests.finish(this.current);
    this.current = null;
    this.finalMode = false;
  }

  /** Chantier 15 — Grande Enquête Finale : débloquée à 5 indices globaux, récompense majeure. */
  beginFinal(): void {
    const gm = GameManager.instance;
    if (!finalMysteryReady(gm.clues.length, gm.finalMysterySolved) || !this.building) return;
    const tpl = gm.cases.find((x) => x.id === 'case_finale_lilas');
    if (!tpl) return;
    this.finalMode = true;
    const c = buildCase({ ...tpl, dynamic: true }, this.building.apartments as unknown as CaseApt[], gm, Math.random, null);
    this.caseData = c;
    this.current = {
      data: { id: 'finale_lilas', title: 'Le Mystère des Lilas', description: 'L’enquête finale de la maison.', residentId: '', mystery: true, caseId: 'case_finale_lilas', choices: [] },
      apartment: null, cardEl: null, bubbleEl: null
    };
    this.suspectMap = c.suspects.map((_, i) => i);
    GameManager.instance.setPaused(true);
    callBridge('showInvestigation', this.current, c, c.suspects);
    this.camera.zoomTo({ x: 0, y: 2.2, z: 12 }, 2.4);
  }
}
