// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as THREE from 'three';
import { UI } from '../src/ui/UI';
import { GameManager } from '../src/core/GameManager';
import { GameRules } from '../src/core/GameRules';
import { CONFIG } from '../src/core/GameConfig';
import { CameraController } from '../src/utils/CameraController';
import { GAUGE_ICONS } from '../src/ui/ux';
import type { UICallbacks, PlanningDayView } from '../src/ui/viewModels';
import type { PendingQuest } from '../src/systems/QuestSystem';
import type { CaseData, QuestData } from '../src/core/types';

function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    }
  } as Storage;
}

function makeCallbacks(): UICallbacks {
  return {
    onChoice: vi.fn(),
    onInvestigate: vi.fn(),
    onDismissSheet: vi.fn(),
    onSuspect: vi.fn(),
    onClue: vi.fn(),
    onSpeed: vi.fn(),
    onToggleRelations: vi.fn(),
    onMagnifier: vi.fn(),
    onRestart: vi.fn(),
    onQuitToTitle: vi.fn(),
    onResume: vi.fn(),
    onPauseMenuOpen: vi.fn(),
    onSettingsChanged: vi.fn(),
    onConcierge: vi.fn(),
    onPostpone: vi.fn(),
    onContractChoose: vi.fn(),
    onCallSpecialist: vi.fn(),
    onTakeLoan: vi.fn(),
    onRevealClue: vi.fn(),
    onCouncilPropose: vi.fn(),
    onLodgeClose: vi.fn(),
    onLodgeOpen: vi.fn(),
    onCancelInvestigation: vi.fn(),
    onPlan: vi.fn(),
    onSchedulePick: vi.fn(), onPlannerClose: vi.fn(),
    onSelfDone: vi.fn(),
    onRefuse: vi.fn(),
    onAdmin: vi.fn(),
    onAdminClose: vi.fn()
  };
}

const quest = (id: string, extra: Partial<QuestData> = {}): QuestData => ({
  id,
  title: 'Quête ' + id,
  description: 'desc ' + id,
  residentId: 'r1',
  mystery: false,
  caseId: '',
  choices: [
    { label: 'Choix A', money: 5, reputation: 2, result: 'ok A' },
    { label: 'Choix B', money: -3, reputation: -1, result: 'ko B' }
  ],
  ...extra
});

const pending = (data: QuestData, withApt = true): PendingQuest => ({
  data,
  apartment: withApt
    ? ({ index: 0, resident: { id: 'r1', name: 'Lucas', color: '#ff0000', lore: 'Lore', tone: 'comique' } } as any)
    : null,
  cardEl: null,
  bubbleEl: null
});

let gm: GameManager;
let ui: UI;
let cb: UICallbacks;
let root: HTMLElement;

const q = (id: string) => root.querySelector('#' + id) as HTMLElement;

beforeEach(() => {
  vi.stubGlobal('localStorage', memStorage());
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  gm = new GameManager();
  root = document.createElement('div');
  document.body.appendChild(root);
  ui = new UI();
  ui.build(root);
  cb = makeCallbacks();
  ui.init(cb);
});
afterEach(() => {
  root.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('UI.build/init + HUD', () => {
  it('build : enregistre le pont uiBridge (callBridge fonctionne)', async () => {
    const { callBridge } = await import('../src/ui/UiBridge');
    callBridge('toast', 'hello');
    expect(q('toast').textContent).toBe('hello');
  });

  it('init : boutons HUD appellent les callbacks', () => {
    (q('btn-pause') as HTMLButtonElement).click();
    expect(cb.onPauseMenuOpen).toHaveBeenCalledTimes(1);
    expect(q('pausemenu').classList.contains('hidden')).toBe(false);
    (q('btn-speed') as HTMLButtonElement).click();
    expect(cb.onSpeed).toHaveBeenCalledTimes(1);
    (q('btn-lodge-investigate') as HTMLButtonElement).click();
    expect(cb.onMagnifier).toHaveBeenCalledTimes(1);
    (q('btn-concierge') as HTMLButtonElement).click();
    expect(cb.onConcierge).toHaveBeenCalledWith('agenda');
  });

  it('structure : pause/vitesse en bas dans #cta-bar, plus de pilule PA/énergie dans le HUD, plus de bouton loupe hors loge', () => {
    expect(q('cta-bar').contains(q('btn-pause'))).toBe(true);
    expect(q('cta-bar').contains(q('btn-speed'))).toBe(true);
    expect(q('hud').contains(q('btn-pause'))).toBe(false);
    expect(q('hud').contains(q('btn-speed'))).toBe(false);
    expect(q('ap-pill')).toBeNull();
    expect(q('ap-val')).toBeNull();
    expect(root.querySelector('.hud-gauges')!.contains(q('g-upkeep'))).toBe(true);
    expect(q('btn-magnifier')).toBeNull();
    expect(q('btn-lodge-investigate')).not.toBeNull();
    expect(q('pane-clues').contains(q('btn-lodge-investigate'))).toBe(true);
  });

  it('chantier 17 : bouton œil Calque Relations dans #cta-bar, le callback toggle le calque', () => {
    expect(q('cta-bar').contains(q('btn-rel-overlay'))).toBe(true);
    (q('btn-rel-overlay') as HTMLButtonElement).click();
    expect(cb.onToggleRelations).toHaveBeenCalledTimes(1);
  });

  it('refreshGauges : jauges remplies + libellés avec icônes SVG', () => {
    gm.money = 80;
    gm.reputation = 10;
    ui.refreshGauges(gm);
    const moneyLabel = q('g-money').querySelector('.label') as HTMLElement;
    expect(moneyLabel.querySelector('svg')).not.toBeNull();
    expect(moneyLabel.textContent?.trim()).toBe('80');
    expect((q('g-money').querySelector('.fill') as HTMLElement).style.width).not.toBe('');
    expect(q('g-rep').classList.contains('critical')).toBe(true); // réputation basse
    expect(q('tier-badge').textContent).toBe('Niv. ' + gm.buildingLevel + ' · ' + GameRules.levelName(gm.buildingLevel));
  });

  it('refreshGauges : jauge d’entretien g-upkeep = moyenne des parties communes, critique si basse', () => {
    gm.commonAreas = { hall: 80, paliers: 60, cave: 70, toit: 60 };
    ui.refreshGauges(gm);
    const upLabel = q('g-upkeep').querySelector('.label') as HTMLElement;
    expect(upLabel.querySelector('svg')).not.toBeNull();
    expect(upLabel.textContent?.trim()).toBe('68');
    expect((q('g-upkeep').querySelector('.fill') as HTMLElement).style.width).toBe('68%');
    expect(q('g-upkeep').classList.contains('critical')).toBe(false);
    expect(q('g-upkeep').getAttribute('aria-valuenow')).toBe('68');
    gm.commonAreas = { hall: 5 };
    ui.refreshGauges(gm);
    expect(q('g-upkeep').classList.contains('critical')).toBe(true);
    expect(upLabel.textContent?.trim()).toBe('5');
  });

  it('plus de barre de progression de la journée sous le HUD (#day-progress supprimée)', () => {
    expect(q('day-progress')).toBeNull();
    expect(q('day-progress-fill')).toBeNull();
  });

  it('setClock / refreshPause / refreshSpeed / refreshMysteries / setHudVisible / setEmpty', () => {
    ui.setClock(0.25, 'day');
    expect(q('clock').textContent?.trim()).toBe('J1 · 12h00');
    expect(q('clock').querySelector('svg')).not.toBeNull();
    ui.setClock(0.8, 'night', 5);
    expect(q('clock').textContent?.trim()).toBe('J5 · 01h12');
    expect(q('clock').querySelector('svg')).not.toBeNull();
    expect(q('day')).toBeNull();
    expect(q('tier-badge')).not.toBeNull();
    ui.refreshPause(gm);
    const pauseSvg = q('btn-pause').innerHTML;
    expect(pauseSvg).toContain('<svg');
    expect(q('btn-pause').getAttribute('aria-label')).toBe('Pause');
    gm.paused = true;
    ui.refreshPause(gm);
    expect(q('btn-pause').innerHTML).toContain('<svg');
    expect(q('btn-pause').innerHTML).not.toBe(pauseSvg);
    expect(q('btn-pause').getAttribute('aria-label')).toBe('Reprendre');
    gm.speed = 3;
    ui.refreshSpeed(gm);
    expect(q('btn-speed').textContent).toBe('×3');
    expect(q('btn-speed').classList.contains('active')).toBe(true);
    ui.refreshMysteries(2);
    expect(q('inv-lodge-badge').textContent).toBe('2');
    expect(q('inv-lodge-badge').classList.contains('hidden')).toBe(false);
    expect(q('btn-lodge-investigate').classList.contains('has-mystery')).toBe(true);
    expect((q('btn-lodge-investigate') as HTMLButtonElement).disabled).toBe(false);
    ui.refreshMysteries(0);
    expect(q('inv-lodge-badge').classList.contains('hidden')).toBe(true);
    expect(q('btn-lodge-investigate').classList.contains('no-mystery')).toBe(true);
    expect((q('btn-lodge-investigate') as HTMLButtonElement).disabled).toBe(true);
    expect(q('inv-lodge-text').textContent).toContain('Aucun mystère');
    ui.setHudVisible(false);
    expect(q('hud').classList.contains('hidden')).toBe(true);
    ui.setEmpty(true);
    expect(q('empty-state').classList.contains('hidden')).toBe(false);
  });
});

describe('UI (cartes et bulles de quêtes)', () => {
  it('spawnCard : carte dans la file, classe mystère, clic => onClick ; removeCard => classe out', () => {
    const onClick = vi.fn();
    const card = ui.spawnCard(quest('q1', { mystery: true }), 'Lucas', onClick);
    expect(q('queue').contains(card)).toBe(true);
    expect(card.className).toContain('is-mystery');
    card.click();
    expect(onClick).toHaveBeenCalledTimes(1);
    ui.removeCard(card);
    expect(card.classList.contains('out')).toBe(true);
  });

  it('spawnBubble + updateBubbles : position translate3d, badge compte à rebours, urgent si criticité > 0.65', () => {
    const bubble = ui.spawnBubble(quest('q1'), 'Lucas', 'r1', () => {});
    expect(q('bubbles-layer').contains(bubble)).toBe(true);
    expect(bubble.querySelector('.qb-badge')!.textContent).toBe('!');
    const apt: any = { column: 0, criticality: 0.9, getBubbleAnchorWorld: () => new THREE.Vector3(0, 0.35, 0) };
    const p: PendingQuest = { data: quest('q1'), apartment: apt, cardEl: null, bubbleEl: bubble };
    const cam = new CameraController(1.6);
    ui.updateBubbles([p], cam.camera, root);
    expect(bubble.style.transform).toContain('translate3d(');
    expect(bubble.classList.contains('urgent')).toBe(true);
    expect(bubble.querySelector('.qb-badge')!.textContent).toBe('3'); // ceil(0.1 * 25)
    ui.removeBubble(bubble);
    expect(bubble.classList.contains('out')).toBe(true);
  });

  it('updateBubbles ignore les entrées sans bulle ni appartement', () => {
    const cam = new CameraController(1.6);
    expect(() => ui.updateBubbles([{ data: quest('q1'), apartment: null, cardEl: null, bubbleEl: null }], cam.camera, root)).not.toThrow();
  });

  it('updateBubbles : quête planifiée réduite en badge compact (J2M) + tâche d’entretien ancrée dans le couloir sans appartement', () => {
    const bubble = ui.spawnBubble(quest('q1'), 'Lucas', 'r1', () => {});
    const apt: any = { column: 0, criticality: 0.9, getBubbleAnchorWorld: () => new THREE.Vector3(0, 0.35, 0) };
    const p: PendingQuest = { data: quest('q1'), apartment: apt, cardEl: null, bubbleEl: bubble };
    gm.schedule = [{ questId: 'q1', day: 2, slot: 'matin', hours: 1, receivedDay: 1 }];
    const cam = new CameraController(1.6);
    ui.updateBubbles([p], cam.camera, root);
    expect(bubble.classList.contains('planned')).toBe(true);
    expect(bubble.classList.contains('urgent')).toBe(false);
    expect(bubble.querySelector('.qb-badge svg')).not.toBeNull();
    expect(bubble.querySelector('.qb-badge')!.textContent).toContain('J2M');
    ui.removeBubble(bubble);

    const commonQ = quest('maint_hall_j1', { residentId: '', maintenance: 'balayer', areaId: 'hall' });
    const cb = ui.spawnBubble(commonQ, 'Hall', '__common__', () => {});
    expect(cb.classList.contains('common-area')).toBe(true);
    const cp: PendingQuest = { data: commonQ, apartment: null, commonAreaId: 'hall', criticality: 0.2, cardEl: null, bubbleEl: cb };
    ui.updateBubbles([cp], cam.camera, root, () => new THREE.Vector3(0, -1, 0.5));
    expect(cb.style.transform).toContain('translate3d(');
    ui.removeBubble(cb);
  });
});

describe('UI (fiche quête via SheetView)', () => {
  it('showSheet : portrait, confiance, sélecteur radio des choix -> Planifier/Valider', () => {
    const p = pending(quest('q1'));
    ui.showSheet(p, 'Lucas');
    expect(q('sheet').classList.contains('hidden')).toBe(false);
    expect(q('sh-name').textContent).toBe('Lucas');
    expect(q('sh-title').textContent).toContain('Quête q1');
    expect(q('sh-choices').children.length).toBe(2);
    expect(q('btn-investigate').classList.contains('hidden')).toBe(true); // pas un mystère
    expect(q('btn-validate')).toBeNull();
    expect(q('btn-postpone')).toBeNull();
    const radios = q('sh-choices').querySelectorAll('input[type="radio"]');
    expect(radios.length).toBe(2);
    const planBtn = q('btn-plan') as HTMLButtonElement;
    expect(planBtn.disabled).toBe(true); // rien de sélectionné
    (radios[0] as HTMLInputElement).click();
    expect((q('sh-choices').children[0] as HTMLElement).classList.contains('selected')).toBe(true);
    expect(planBtn.disabled).toBe(false);
    expect(planBtn.classList.contains('choice-ready')).toBe(true);
    planBtn.click();
    expect(p.chosenChoice).toBe(p.data.choices[0]);
    expect(cb.onPlan).toHaveBeenCalledWith(p);
    // sélecteur radio : un seul choix à la fois
    (radios[1] as HTMLInputElement).click();
    expect((radios[0] as HTMLInputElement).checked).toBe(false);
    expect((radios[1] as HTMLInputElement).checked).toBe(true);
    planBtn.click();
    expect(p.chosenChoice).toBe(p.data.choices[1]);
  });

  it('showSheet : les choix n’affichent plus de coût PA et activent Planifier en vert (choice-ready)', () => {
    const p = pending(quest('q1'));
    ui.showSheet(p, 'Lucas');
    expect(q('sh-meta').textContent).toContain('1h dans l’emploi du temps');
    expect(q('sh-meta').querySelectorAll('svg').length).toBeGreaterThanOrEqual(2);
    expect(q('sh-choices').children[0].textContent).not.toContain('PA');
    const planBtn = q('btn-plan') as HTMLButtonElement;
    expect(planBtn.disabled).toBe(true);
    expect(planBtn.classList.contains('choice-ready')).toBe(false);
    (q('sh-choices').children[0].querySelector('input') as HTMLInputElement).click();
    expect(planBtn.disabled).toBe(false);
    expect(planBtn.classList.contains('choice-ready')).toBe(true);
    const pm = pending(quest('myst', { mystery: true, caseId: 'c1' }));
    ui.showSheet(pm, 'Lucas');
    expect(q('sh-meta').textContent).toContain('Enquête');
    expect(q('sh-meta').textContent).not.toContain('PA');
  });

  it('showSheet quête mystère : pas de choix, bouton enquêter visible ; hideSheet ferme', () => {
    const p = pending(quest('myst', { mystery: true, caseId: 'c1' }));
    ui.showSheet(p, 'Lucas');
    expect(q('sh-choices').children.length).toBe(0);
    expect(q('sh-plan-actions').classList.contains('hidden')).toBe(true);
    expect(q('btn-investigate').classList.contains('hidden')).toBe(false);
    (q('btn-investigate') as HTMLButtonElement).click();
    expect(cb.onInvestigate).toHaveBeenCalledWith(p);
    ui.hideSheet();
    expect(q('sheet').classList.contains('hidden')).toBe(true);
    expect(q('sheet-backdrop').classList.contains('hidden')).toBe(true);
  });

  it('fermeture fiche : bouton close et backdrop => onDismissSheet', () => {
    ui.showSheet(pending(quest('q1')), 'Lucas');
    (q('btn-sheet-close') as HTMLButtonElement).click();
    expect(cb.onDismissSheet).toHaveBeenCalledTimes(1);
    q('sheet-backdrop').click();
    expect(cb.onDismissSheet).toHaveBeenCalledTimes(2);
  });
});

  it('showSheet : option « Le faire moi-même » intégrée aux choix radio avec -50 % réputation', () => {
    const p = pending(quest('fuite', { specialist: 'plombier', hours: 2 }));
    ui.showSheet(p, 'Lucas');
    const radios = Array.from(q('sh-choices').querySelectorAll('input[type="radio"]')) as HTMLInputElement[];
    const selfRadio = radios.find((r) => r.value === '__selfdone__')!;
    expect(selfRadio).toBeDefined();
    expect(selfRadio.closest('.choice')?.textContent).toContain('-50 % réputation');
    selfRadio.click();
    (q('btn-plan') as HTMLButtonElement).click();
    expect(p.selfDone).toBe(true);
    expect(cb.onPlan).toHaveBeenCalledWith(p);
    ui.showSheet(pending(quest('q1')), 'Lucas');
    expect(q('sh-choices').querySelector('input[value="__selfdone__"]')).toBeNull();
  });

describe('UI (overlays : toast, floatText, flash, game over, pause, réglages)', () => {
  it('toast / floatText / flash', () => {
    ui.toast('Bonjour');
    expect(q('toast').textContent).toBe('Bonjour');
    expect(q('toast').classList.contains('hidden')).toBe(false);
    ui.floatText('+5 F', 'pos');
    const f = q('float-layer').lastElementChild as HTMLElement;
    expect(f.className).toBe('float-text pos');
    expect(f.textContent).toBe('+5 F');
    ui.flash('#ff0000');
    expect(q('flash').style.background).toBe('rgb(255, 0, 0)');
    expect(q('flash').classList.contains('go')).toBe(true);
  });

  it('showGameOver : panneau + médaille SVG + record', () => {
    gm.day = 7;
    ui.showGameOver(gm);
    expect(q('gameover').classList.contains('hidden')).toBe(false);
    expect(q('over-medal').querySelector('svg')).not.toBeNull();
    expect(q('over-best').textContent).toContain('Nouveau record');
    (q('btn-restart') as HTMLButtonElement).click();
    expect(cb.onRestart).toHaveBeenCalledTimes(1);
    (q('btn-title') as HTMLButtonElement).click();
    expect(cb.onQuitToTitle).toHaveBeenCalledTimes(1);
  });

  it('pause menu + réglages : ouverture/fermeture, changement de réglage notifié, ligne mise à jour APK', () => {
    ui.showPauseMenu();
    expect(q('pausemenu').classList.contains('hidden')).toBe(false);
    (q('btn-resume') as HTMLButtonElement).click();
    expect(cb.onResume).toHaveBeenCalledTimes(1);
    (q('btn-quit') as HTMLButtonElement).click();
    expect(cb.onQuitToTitle).toHaveBeenCalledTimes(1);
    localStorage.setItem('leconcierge.apkUpdate', JSON.stringify({ build: 32, apkUrl: 'releases/apk/concierge-32.apk' }));
    ui.showSettings(true); // depuis la pause : ferme le menu pause
    expect(q('pausemenu').classList.contains('hidden')).toBe(true);
    expect(q('settings').classList.contains('hidden')).toBe(false);
    expect(q('set-update').classList.contains('hidden')).toBe(false); // APK dispo => ligne visible
    expect((q('set-update').querySelector('a') as HTMLAnchorElement).href).toContain('concierge-32.apk');
    (q('set-sfx') as HTMLInputElement).checked = false;
    q('set-sfx').dispatchEvent(new window.Event('change'));
    expect(cb.onSettingsChanged).toHaveBeenCalledWith(expect.objectContaining({ sfx: false }));
    ui.hideSettings(); // depuis la pause => rouvre le menu pause
    expect(q('settings').classList.contains('hidden')).toBe(true);
    expect(q('pausemenu').classList.contains('hidden')).toBe(false);
    ui.showSettings(false); // hors pause
    (q('btn-settings-close') as HTMLButtonElement).click();
    expect(q('settings').classList.contains('hidden')).toBe(true);
    expect(q('pausemenu').classList.contains('hidden')).toBe(false); // inchangé hors pause
    ui.hidePauseMenu();
    expect(q('pausemenu').classList.contains('hidden')).toBe(true);
  });
});

describe('UI (vue enquête)', () => {
  const caseData: CaseData = {
    id: 'c1',
    questId: 'myst',
    briefing: 'Briefing de l’affaire',
    clues: ['c1', 'c2'],
    suspects: ['s0', 's1'],
    correct: 0,
    success: 'ok',
    fail: 'ko',
    money: 5,
    reputation: 5
  };

  it('showInvestigation : briefing, indices, suspects désactivés tant qu’aucun indice lu', () => {
    const p = pending(quest('myst', { mystery: true, caseId: 'c1' }));
    ui.showInvestigation(p, caseData, ['s0', 's1']);
    expect(q('investigation').classList.contains('hidden')).toBe(false);
    expect(q('inv-briefing').textContent).toBe('Briefing de l’affaire');
    expect(q('inv-clues').children.length).toBe(2);
    expect(q('inv-suspects').children.length).toBe(2);
    expect((q('inv-suspects').children[0] as HTMLButtonElement).disabled).toBe(true);
    expect(q('inv-note').classList.contains('hidden')).toBe(false);
    (q('inv-clues').children[0] as HTMLElement).click();
    expect(cb.onClue).toHaveBeenCalledWith(0, expect.stringContaining('Indice 1'));
    ui.markClueRead(0);
    expect(q('inv-count').textContent).toBe('Indices : 1/2');
    expect((q('inv-suspects').children[0] as HTMLButtonElement).disabled).toBe(false); // débloqués
    ui.markClueRead(0); // déjà lu => pas de double compte
    expect(q('inv-count').textContent).toBe('Indices : 1/2');
    (q('inv-suspects').children[1] as HTMLElement).click();
    expect(cb.onSuspect).toHaveBeenCalledWith(1);
    ui.showClue('Détail indice');
    expect(q('inv-info').textContent).toBe('Détail indice');
    ui.setSuspectsEnabled(false);
    expect((q('inv-suspects').children[0] as HTMLButtonElement).disabled).toBe(true);
    ui.hideInvestigation();
    expect(q('investigation').classList.contains('hidden')).toBe(true);
  });

  it('showInvestigation sans cas : briefing par défaut', () => {
    ui.showInvestigation(pending(quest('myst')), null);
    expect(q('inv-briefing').textContent).toBe('Affaire classée sans preuves.');
  });
});

describe('UI (fiche : jauges moral et aimé)', () => {
  it('showSheet affiche moral + aimé (valeur, barre, classe low sous 20)', () => {
    const p = pending(quest('q1'));
    gm.adjustMorale('r1', -45); // 5
    ui.showSheet(p, 'Lucas');
    expect(q('sh-morale-val').textContent).toContain('5');
    expect((q('sh-morale-fill') as HTMLElement).classList.contains('low')).toBe(true);
    expect((q('sh-morale-fill') as HTMLElement).style.width).toBe('6%'); // minimum visible
    expect(q('sh-liked-val').textContent).toContain(String(CONFIG.gaugeStart));
    expect((q('sh-liked-fill') as HTMLElement).classList.contains('low')).toBe(false);
  });
});

describe('UI — écran dédié « Planifier » (calendrier, hors loge concierge)', () => {
  const planningDays = (): PlanningDayView[] =>
    [1, 2].map((day) => ({
      day,
      isToday: day === 1,
      specialists: [],
      slots: CONFIG.planningSlots.map((s) => ({
        id: s.id,
        label: s.label,
        icon: s.icon,
        startHour: s.startHour,
        capacity: s.hours,
        used: 0,
        remaining: s.hours,
        current: false,
        entries: []
      }))
    }));

  it('showPlanner : ouvre l’écran dédié (grille dans #pl-planning, pilule jour) sans ouvrir la loge', () => {
    expect(ui.isPlannerOpen()).toBe(false);
    ui.showPlanner(planningDays(), [], 0, 'day', 1);
    expect(ui.isPlannerOpen()).toBe(true);
    expect(q('planner').classList.contains('hidden')).toBe(false);
    expect(q('planner-backdrop').classList.contains('hidden')).toBe(false);
    expect(q('lodge').classList.contains('hidden')).toBe(true); // la vie concierge n'est pas ouverte
    expect(q('pl-day').textContent).toContain('J1');
    expect(q('pl-planning').querySelectorAll('.ag-grid-day').length).toBe(2);
    expect(q('pl-planning').querySelectorAll('.ag-grid-cell').length).toBe(2 * CONFIG.planningSlots.length);
  });

  it('mode pick dans le planner : hint + cellule créneau cliquable -> onSchedulePick ; fermeture (✕ ou backdrop) -> onPlannerClose', () => {
    ui.showPlanner(planningDays(), [], 0, 'day', 1);
    ui.beginPlannerPick(pending(quest('q1')));
    expect(q('pl-pick-hint').classList.contains('hidden')).toBe(false);
    expect(q('pl-pick-hint').textContent).toContain('q1');
    expect(q('pl-planning').querySelector('.ag-grid-day.pickable')).toBeNull(); // pas de redirection silencieuse par jour
    const cellBtn = q('pl-planning').querySelector('.ag-grid-cell.pickable[data-day="1"][data-slot="aprem"]') as HTMLElement;
    expect(cellBtn).toBeTruthy();
    cellBtn.click();
    expect(cb.onSchedulePick).toHaveBeenCalledWith(1, 'aprem');
    (q('btn-planner-close') as HTMLButtonElement).click();
    expect(cb.onPlannerClose).toHaveBeenCalledTimes(1);
    q('planner-backdrop').click();
    expect(cb.onPlannerClose).toHaveBeenCalledTimes(2);
    ui.hidePlanner();
    expect(ui.isPlannerOpen()).toBe(false);
    expect(q('planner').classList.contains('hidden')).toBe(true);
  });

  it('setPlannerPlanning : rafraîchit la grille du planner ouvert (créneau pris entre-temps)', () => {
    ui.showPlanner(planningDays(), [], 0, 'day', 1);
    const full = planningDays();
    full[0].slots = full[0].slots.map((s) => ({ ...s, used: s.capacity, remaining: 0 }));
    ui.setPlannerPlanning(full, 0);
    expect(q('pl-planning').querySelector('.ag-grid-cell[data-day="1"][data-slot="matin"]')!.textContent).toContain('4/4h');
    ui.hidePlanner();
  });
});

describe('Chantier 03 — badge d\u2019\u00e9ch\u00e9ance lisible dans la fiche (SheetView)', () => {
  it('deadline aujourd\u2019hui : \u00ab Expire aujourd\u2019hui \u00e0 16h \u00bb dans sh-meta', () => {
    const p = pending(quest('q1', { urgence: 3 }));
    (p as any).spawnDay = 1; (p as any).spawnHour = 10;
    (p as any).deadlineDay = 1; (p as any).deadlineHour = 16;
    ui.showSheet(p, 'Lucas');
    expect(q('sh-meta').textContent).toContain('Expire aujourd\u2019hui \u00e0 16h');
  });

  it('deadline un autre jour : \u00ab Expire J+1 \u00e0 11h \u00bb', () => {
    const p = pending(quest('q2', { urgence: 1 }));
    (p as any).spawnDay = 1; (p as any).spawnHour = 11;
    (p as any).deadlineDay = 2; (p as any).deadlineHour = 11;
    ui.showSheet(p, 'Lucas');
    expect(q('sh-meta').textContent).toContain('Expire J+1 \u00e0 11h');
  });

  it('sans deadline connue : pas de badge', () => {
    ui.showSheet(pending(quest('q3')), 'Lucas');
    expect(q('sh-meta').textContent).not.toContain('Expire');
  });
});

describe('Chantier 06 — bulle en cours d\u2019exécution (.in-progress)', () => {
  it('entrée du créneau courant avec resolveAtHour : classe .in-progress + barre de progression', () => {
    const bubble = ui.spawnBubble(quest('q1'), 'Lucas', 'r1', () => {});
    const apt: any = { column: 0, criticality: 0, getBubbleAnchorWorld: () => new THREE.Vector3(0, 0.35, 0) };
    const p: PendingQuest = { data: quest('q1'), apartment: apt, cardEl: null, bubbleEl: bubble };
    gm.schedule = [{ questId: 'q1', day: 1, slot: 'matin', hours: 2, receivedDay: 1, resolveAtHour: 10 }];
    const cam = new CameraController(1.6);
    ui.updateBubbles([p], cam.camera, root, undefined, { slot: 'matin', hour: 8 });
    expect(bubble.classList.contains('in-progress')).toBe(true);
    const bar = bubble.querySelector('.qb-prog') as HTMLElement | null;
    expect(bar).not.toBeNull();
    expect(bar!.style.width).toBe('33%'); // (8h - 7h) / (10h - 7h) = 1/3
    ui.removeBubble(bubble);
  });

  it('entrée planifiée un autre jour : pas de .in-progress', () => {
    const bubble = ui.spawnBubble(quest('q2'), 'Lucas', 'r1', () => {});
    const apt: any = { column: 0, criticality: 0, getBubbleAnchorWorld: () => new THREE.Vector3(0, 0.35, 0) };
    const p: PendingQuest = { data: quest('q2'), apartment: apt, cardEl: null, bubbleEl: bubble };
    gm.schedule = [{ questId: 'q2', day: 2, slot: 'soir', hours: 1, receivedDay: 1 }];
    const cam = new CameraController(1.6);
    ui.updateBubbles([p], cam.camera, root, undefined, { slot: 'matin', hour: 8 });
    expect(bubble.classList.contains('in-progress')).toBe(false);
    ui.removeBubble(bubble);
  });
});

describe('Chantier 10 — HUD : flux net, seuil niveau, priorité concierge', () => {
  it('refreshMoneyTrend : flux net quotidien +4/j vert ou -2/j rouge', () => {
    ui.refreshMoneyTrend(4);
    const trend = q('g-money').querySelector('.trend') as HTMLElement;
    expect(trend.textContent).toBe('+4/j');
    expect(trend.classList.contains('pos')).toBe(true);
    ui.refreshMoneyTrend(-2);
    expect(trend.textContent).toBe('-2/j');
    expect(trend.classList.contains('neg')).toBe(true);
  });

  it('refreshRepTarget : repère de seuil du prochain niveau (masqué au Niv. max)', () => {
    ui.refreshRepTarget(45);
    const marker = q('g-rep').querySelector('.gauge-threshold') as HTMLElement;
    expect(marker).not.toBeNull();
    expect(marker.classList.contains('hidden')).toBe(false);
    ui.refreshRepTarget(null);
    expect(marker.classList.contains('hidden')).toBe(true);
  });

  it('refreshConciergeBadge priorité : .prio-urgent / .prio-action / .prio-info', () => {
    ui.refreshConciergeBadge({ prio: 'urgent' });
    const badge = q('concierge-badge');
    expect(badge.classList.contains('prio-urgent')).toBe(true);
    ui.refreshConciergeBadge({ prio: 'action' });
    expect(badge.classList.contains('prio-action')).toBe(true);
    expect(badge.classList.contains('prio-urgent')).toBe(false);
    ui.refreshConciergeBadge({ prio: 'info', count: 4 });
    expect(badge.classList.contains('prio-info')).toBe(true);
    expect(badge.textContent).toBe('4');
  });

  it('refreshLobbyQueue : mini-compteur lobby \u00ab En attente : X \u00b7 Planifi\u00e9es : Y \u00bb (masqu\u00e9 si vide)', () => {
    ui.refreshLobbyQueue(2, 3);
    const el = document.getElementById('lobby-queue-count') as HTMLElement;
    expect(el).not.toBeNull();
    expect(el.classList.contains('hidden')).toBe(false);
    expect(el.textContent).toContain('En attente : 2');
    expect(el.textContent).toContain('Planifi\u00e9es : 3');
    ui.refreshLobbyQueue(0, 0);
    expect(el.classList.contains('hidden')).toBe(true);
  });
});
