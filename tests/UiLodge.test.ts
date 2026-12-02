// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { UI } from '../src/ui/UI';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { TimeSystem } from '../src/core/TimeSystem';
import { TitleScreen } from '../src/ui/TitleScreen';
import { Tutorial } from '../src/ui/Tutorial';
import { deltaSpan, tagSpan } from '../src/ui/domHelpers';
import type { UICallbacks, LodgeItem, PlanningDayView, ScheduleEntryView } from '../src/ui/viewModels';
import type { PendingQuest } from '../src/systems/QuestSystem';
import type { BuildingLabel, CaseData, CouncilProposalData, ContractData, QuestData } from '../src/core/types';
import tutorialJson from '../public/data/tutorial.json';
import type { TutorialStepData } from '../src/core/types';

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
  description: 'd',
  residentId: 'r1',
  mystery: false,
  caseId: '',
  choices: [{ label: 'A', money: 1, reputation: 1, result: 'ok' }],
  ...extra
});

const item = (id: string, extra: Partial<QuestData> = {}): LodgeItem => ({
  quest: { data: quest(id, extra), apartment: { criticality: 0.2, resident: { id: 'r1' } } as any, cardEl: null, bubbleEl: null },
  who: 'Lucas',
  aptLabel: 'A1',
  mystery: false,
  urgent: true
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

const entryView = (over: Partial<ScheduleEntryView> = {}): ScheduleEntryView => ({
  questId: 'fuite',
  title: 'Quête fuite',
  who: 'Lucas',
  day: 1,
  slot: 'matin',
  slotLabel: 'Matin',
  hours: 2,
  receivedDay: 1,
  daysDelayed: 0,
  repAfterDelay: 5,
  overdue: false,
  ...over
});

const planningWith = (days: number, entries: ScheduleEntryView[] = [], specialists: { day: number; s: any }[] = []): PlanningDayView[] =>
  Array.from({ length: days }, (_, i) => {
    const day = 1 + i;
    return {
      day,
      isToday: day === 1,
      specialists: specialists.filter((x) => x.day === day).map((x) => x.s),
      slots: CONFIG.planningSlots.map((s) => {
        const mine = entries.filter((e) => e.day === day && e.slot === s.id);
        const used = mine.reduce((a, e) => a + e.hours, 0);
        return {
          id: s.id,
          label: s.label,
          icon: s.icon,
          startHour: s.startHour,
          capacity: s.hours,
          used,
          remaining: s.hours - used,
          current: false,
          entries: mine
        };
      })
    };
  });

it('agenda : grille emploi du temps (jours x créneaux 4h/4h/2h) + spécialistes + refresh via setPlanning', () => {
  gm.quests = [quest('fuite')];
  const planning = planningWith(4, [entryView()], [{ day: 2, s: { kind: 'plombier', arrivalDay: 2, tier: 'urgence', questId: 'fuite' } }]);
  ui.showAgenda({ day: 1, phase: 'day', progress: 0, planning, overdue: [] }, [item('fuite')]);
  expect(q('ag-planning').querySelectorAll('.ag-grid-row').length).toBe(1 + CONFIG.planningSlots.length);
  expect(q('ag-planning').querySelectorAll('.ag-grid-day').length).toBe(4);
  const cell = q('ag-planning').querySelector('.ag-grid-cell[data-day="1"][data-slot="matin"]') as HTMLElement;
  expect(cell.textContent).toContain('2/4h');
  expect(cell.querySelector('.ag-cell-chip')!.textContent).toContain('Quête fuite');
  expect(q('ag-spec').textContent).toContain('J2');
  expect(q('ag-spec').textContent).toContain('Plombier');
  ui.setPlanning(planningWith(4));
  expect(q('ag-planning').querySelectorAll('.ag-cell-chip').length).toBe(0);
});

describe('LodgeView (loge du concierge)', () => {
  it('showAgenda : onglet agenda allégé (sans Rondes de la loge ni Rendez-vous redondants)', () => {
    const it1 = item('q1');
    ui.showAgenda({ day: 1, phase: 'day', progress: 0.5, planning: [], overdue: [] }, [it1]);
    expect(ui.isLodgeOpen()).toBe(true);
    expect(ui.openTab).toBe('agenda');
    expect(q('lodge').classList.contains('hidden')).toBe(false);
    expect(q('agenda').classList.contains('hidden')).toBe(false);
    expect(q('ag-items')).toBeNull();
    expect(q('ag-routines')).toBeNull();
    expect(q('ag-day').textContent).toContain('planifi');
    expect(q('ag-planning')).not.toBeNull();
  });

  it('switchTab : un seul panneau visible à la fois ; phone affiche appels + spécialistes + crédit', () => {
    ui.showAgenda({ day: 1, phase: 'day', progress: 0, planning: [], overdue: [] }, [item('q1')]);
    ui.switchTab('phone');
    expect(q('phone').classList.contains('hidden')).toBe(false);
    expect(q('agenda').classList.contains('hidden')).toBe(true);
    expect(q('ph-count').textContent).toContain('1 appel');
    expect(q('ph-items').children.length).toBe(1);
    (q('ph-items').children[0] as HTMLElement).click();
    expect(cb.onLodgeOpen).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ id: 'q1' }) }));
    gm.specialists = [{ kind: 'plombier', arrivalDay: 3 }];
    ui.switchTab('phone'); // re-render avec spécialistes en attente
    expect(q('ph-spec-link').textContent).toContain('1 intervention');
    expect((q('btn-loan') as HTMLButtonElement).disabled).toBe(false);
    (q('btn-loan') as HTMLButtonElement).click();
    expect(cb.onTakeLoan).toHaveBeenCalledTimes(1);
    gm.loan = { remaining: 9, perDay: 3 };
    ui.switchTab('phone');
    expect((q('btn-loan') as HTMLButtonElement).disabled).toBe(true);
    expect(q('btn-loan').textContent).toContain('Crédit en cours');
    const specBtn = root.querySelector('.ph-spec-btn[data-kind="detective"]') as HTMLButtonElement;
    expect(specBtn.disabled).toBe(true); // aucune doléance détective en attente
    ui.showPhone([item('q_det', { specialist: 'detective' })]);
    expect(specBtn.disabled).toBe(false);
    specBtn.click();
    expect(cb.onCallSpecialist).toHaveBeenCalledWith('detective', 'standard');
  });

  it('phone : paliers d’appel (prix = délai), bouton au coût du palier choisi, appel lié à une quête', () => {
    ui.showAgenda({ day: 1, phase: 'day', progress: 0, planning: [], overdue: [] }, [item('fuite', { specialist: 'plombier', title: 'Fuite d’eau' })]);
    ui.switchTab('phone');
    const tiers = root.querySelectorAll('.ph-tier-btn');
    expect(tiers.length).toBe(3);
    expect((root.querySelector('.ph-tier-btn[data-tier="standard"]') as HTMLElement).classList.contains('active')).toBe(true);
    const plom = root.querySelector('.ph-spec-btn[data-kind="plombier"]') as HTMLButtonElement;
    expect(plom.textContent).toContain(CONFIG.specialistTiers.standard.cost + ' F');
    expect(plom.textContent).toContain('J+');
    (root.querySelector('.ph-tier-btn[data-tier="eco"]') as HTMLButtonElement).click();
    expect((root.querySelector('.ph-tier-btn[data-tier="eco"]') as HTMLElement).classList.contains('active')).toBe(true);
    expect(plom.textContent).toContain(CONFIG.specialistTiers.eco.cost + ' F');
    plom.click();
    expect(cb.onCallSpecialist).toHaveBeenCalledWith('plombier', 'eco');
    expect(q('ph-quests')).toBeNull(); // Chantier 11 : doléances gérées depuis la fiche
  });

  it('phone : palier urgence désactivé si fonds insuffisants', () => {
    gm.money = CONFIG.specialistTiers.urgence.cost - 1;
    ui.showPhone([item('q1', { specialist: 'plombier' })]);
    const urg = root.querySelector('.ph-tier-btn[data-tier="urgence"]') as HTMLButtonElement;
    expect(urg.disabled).toBe(true);
    const plom = root.querySelector('.ph-spec-btn[data-kind="plombier"]') as HTMLButtonElement;
    plom.click(); // palier standard encore abordable
    expect(cb.onCallSpecialist).toHaveBeenCalledWith('plombier', 'standard');
  });

  it('agenda : mode planification (beginSchedulePick) — cellules réservables cliquables, puis clearSchedulePick', () => {
    const it1 = item('q1');
    ui.showAgenda({ day: 1, phase: 'day', progress: 0, planning: planningWith(2), overdue: [] }, [it1]);
    ui.beginSchedulePick(it1.quest);
    expect(q('ag-pick-hint').classList.contains('hidden')).toBe(false);
    expect(q('ag-pick-hint').textContent).toContain('q1');
    expect(q('ag-planning').querySelector('.ag-grid-day.pickable')).toBeNull();
    const cellPick = q('ag-planning').querySelector('.ag-grid-cell.pickable[data-day="1"][data-slot="aprem"]') as HTMLButtonElement;
    expect(cellPick).toBeTruthy();
    cellPick.click();
    expect(cb.onSchedulePick).toHaveBeenCalledWith(1, 'aprem');
    ui.clearSchedulePick();
    expect(q('ag-pick-hint').classList.contains('hidden')).toBe(true);
    expect(q('ag-planning').querySelectorAll('.ag-grid-cell.pickable').length).toBe(0);
    // Hydratation préalable puis bascule vers Immeuble : contenu et pilule présents
    ui.setImmeuble({
      apartments: [{ label: '0B', name: 'Lucas', status: 'present', trust: 0, morale: 55, liked: 55, hasQuest: false }],
      areas: [{ id: 'hall', name: 'Hall', condition: 64 }],
      skills: [], maintenanceDone: 0, maintenanceMax: 2, level: 1, levelName: 'Insalubre', clean: 64, cleanMax: 100,
      floorsUnlocked: 1, floorsTotal: 4, nextLevel: null, label: 'banal' as BuildingLabel, labelText: 'Ordinaire', security: 60, avgNoise: 0, netFlux: 4
    });
    ui.setCouncil({ day: 1, nextMeetingDay: 4, meetingActive: false, money: 50, proposals: [], rules: [], improvements: [] });
    (root.querySelector('#lodge-tabs [data-tab="immeuble"]') as HTMLButtonElement).click();
    expect(q('im-day').textContent).toContain('F/j');
    expect(q('im-apts').children.length).toBe(1);
    (root.querySelector('#lodge-tabs [data-tab="council"]') as HTMLButtonElement).click();
    expect(q('cs-pill').textContent).toContain('J4');
    expect(q('cs-rules').textContent).toContain('Aucune');
  });

  it('agenda mode pick de nuit (23h) : aucune cellule du jour courant cliquable, demain oui ; cellules passées estompées', () => {
    const it1 = item('q1');
    ui.showAgenda({ day: 1, phase: 'night', progress: TimeSystem.progressAtHour(23), planning: planningWith(2), overdue: [] }, [it1]);
    ui.beginSchedulePick(it1.quest);
    expect(q('ag-planning').querySelector('.ag-grid-cell.pickable[data-day="1"]')).toBeNull();
    expect(q('ag-planning').querySelector('.ag-grid-cell.pickable[data-day="2"]')).toBeTruthy();
    expect(q('ag-planning').querySelectorAll('.ag-grid-cell[data-day="1"].past').length).toBe(CONFIG.planningSlots.length);
    expect(q('ag-planning').querySelectorAll('.ag-grid-cell[data-day="2"].past').length).toBe(0);
    ui.clearSchedulePick();
  });

  it('agenda mode pick en journée (12h) et créneau en cours (19h12 vs 20h30) : planifiable tant qu’assez d’heures restent', () => {
    const it1 = item('q1');
    ui.showAgenda({ day: 1, phase: 'day', progress: TimeSystem.progressAtHour(12), planning: planningWith(2), overdue: [] }, [it1]);
    ui.beginSchedulePick(it1.quest);
    expect(q('ag-planning').querySelector('.ag-grid-cell.pickable[data-day="1"][data-slot="aprem"]')).toBeTruthy();
    expect(q('ag-planning').querySelectorAll('.ag-grid-cell[data-day="1"].past').length).toBe(1); // seul le matin est passé
    ui.clearSchedulePick();
    // À 19h12 il reste 1h entière sur le créneau Soir (19h-21h) => une tâche de 1h peut s'y planifier
    ui.showAgenda({ day: 1, phase: 'day', progress: TimeSystem.progressAtHour(19.2), planning: planningWith(2), overdue: [] }, [it1]);
    ui.beginSchedulePick(it1.quest);
    const soirCell = q('ag-planning').querySelector('.ag-grid-cell[data-day="1"][data-slot="soir"]') as HTMLButtonElement;
    expect(soirCell.classList.contains('pickable')).toBe(true);
    ui.clearSchedulePick();
    // À 20h30 il reste 0h entière => le créneau Soir est passé / verrouillé
    ui.showAgenda({ day: 1, phase: 'day', progress: TimeSystem.progressAtHour(20.5), planning: planningWith(2), overdue: [] }, [it1]);
    ui.beginSchedulePick(it1.quest);
    const soirLate = q('ag-planning').querySelector('.ag-grid-cell[data-day="1"][data-slot="soir"]') as HTMLButtonElement;
    expect(soirLate.classList.contains('past')).toBe(true);
    expect(soirLate.classList.contains('pickable')).toBe(false);
    vi.mocked(cb.onSchedulePick).mockClear();
    soirLate.click();
    expect(cb.onSchedulePick).not.toHaveBeenCalled();
    ui.clearSchedulePick();
  });

  it('agenda : créneau plein non cliquable en mode pick ; chip verrouillée cliquable -> onLodgeOpen ; retard affiché', () => {
    const itF = item('fuite');
    const full = entryView({ hours: 4 });
    const late = entryView({ questId: 'fuite', day: 1, slot: 'soir', slotLabel: 'Soir', hours: 2, receivedDay: 1, daysDelayed: 0 });
    ui.showAgenda({ day: 1, phase: 'day', progress: 0, planning: planningWith(2, [full, late]), overdue: [entryView({ questId: 'old', title: 'Vieux truc', day: 0, slot: 'soir', slotLabel: 'Soir', daysDelayed: 2 })] }, [itF]);
    ui.beginSchedulePick(itF.quest); // 1h : tant qu'un créneau du J1 tient, au moins une cellule J1 est cliquable
    expect(q('ag-planning').querySelector('.ag-grid-cell.pickable[data-day="1"]')).toBeTruthy();
    ui.clearSchedulePick();
    // tous les créneaux du J1 pleins => aucune cellule J1 cliquable, J2 oui
    const fullPlanning = planningWith(2, [entryView({ hours: 4 }), entryView({ questId: 'f2', slot: 'aprem', slotLabel: 'Après-midi', hours: 4 }), entryView({ questId: 'f3', slot: 'soir', slotLabel: 'Soir', hours: 2 })]);
    ui.showAgenda({ day: 1, phase: 'day', progress: 0, planning: fullPlanning, overdue: [entryView({ questId: 'old', title: 'Vieux truc', day: 0, slot: 'soir', slotLabel: 'Soir', daysDelayed: 2 })] }, [itF]);
    ui.beginSchedulePick(itF.quest);
    expect(q('ag-planning').querySelector('.ag-grid-cell.pickable[data-day="1"]')).toBeNull();
    expect(q('ag-planning').querySelector('.ag-grid-cell.pickable[data-day="2"]')).toBeTruthy();
    ui.clearSchedulePick();
    expect(q('ag-planning').textContent).toContain('En retard (1)');
    expect(q('ag-planning').textContent).toContain('Vieux truc');
    const chip = q('ag-planning').querySelector('.ag-cell-chip') as HTMLElement;
    expect(chip.classList.contains('locked')).toBe(true);
    (chip.querySelector('.ag-chip-open') as HTMLButtonElement).click();
    expect(cb.onLodgeOpen).toHaveBeenCalledWith(itF.quest);
    expect(chip.querySelector('.ag-chip-x')).toBeNull();
  });

  it('onglet conseil : réunion du jour, propositions cliquables, désactivées si fonds insuffisants', () => {
    const p1: CouncilProposalData = {
      id: 'p1', kind: 'rule', title: 'Règle calme', description: 'd', cost: 10, reputation: 2,
      moneyPerDay: 0, calm: true, trustAll: 1, accepted: 'a', rejected: 'r'
    };
    ui.showCouncil({ day: 4, nextMeetingDay: 8, meetingActive: true, money: 50, proposals: [p1], rules: [p1], improvements: [] });
    expect(q('council').classList.contains('hidden')).toBe(false);
    expect(q('cs-pill').textContent).toContain('J4');
    expect(q('cs-proposals').children.length).toBe(1);
    expect(q('cs-rules').children.length).toBe(1);
    const row = q('cs-proposals').children[0] as HTMLButtonElement;
    expect(row.disabled).toBe(false);
    row.click();
    expect(cb.onCouncilPropose).toHaveBeenCalledWith('p1');
    ui.showCouncil({ day: 5, nextMeetingDay: 8, meetingActive: false, money: 5, proposals: [], rules: [], improvements: [] });
    expect(q('cs-pill').textContent).toContain('J8');
    expect(q('cs-proposals-empty').classList.contains('hidden')).toBe(true);
  });

  it('onglet conseil : une ligne de travaux affiche l’élément et le niveau (niv. X/3), chip idem', () => {
    const w1: CouncilProposalData = {
      id: 'w1', kind: 'improvement', title: 'Escalier niv. 2', description: 'd', cost: 10, reputation: 2,
      moneyPerDay: 0, calm: false, trustAll: 0, accepted: 'a', rejected: 'r',
      work: { element: 'escalier', level: 2, asset: 'stair_lvl2' }
    };
    ui.showCouncil({ day: 4, nextMeetingDay: 8, meetingActive: true, money: 50, proposals: [w1], rules: [], improvements: [w1] });
    const row = q('cs-proposals').children[0] as HTMLElement;
    expect(row.textContent).toContain('Cage d’escalier');
    expect(row.textContent).toContain('niv. 2/3');
    const chip = q('cs-improvements').children[0] as HTMLElement;
    expect(chip.textContent).toContain('Escalier niv. 2');
  });

  it('onglet immeuble : appartements, compétences', () => {
    ui.showImmeuble({
      apartments: [{ label: 'A1', name: 'Lucas', status: 'vacant', trust: -1, morale: 12, liked: 64, hasQuest: true }],
      areas: [{ id: 'hall', name: 'Hall', condition: 20 }],
      skills: [{ id: 'bricolage', name: 'Bricolage', icon: '🔨', level: 1, xp: 5, nextXp: 12, nextLabel: 'Niv 2' }],
      maintenanceDone: 0,
      maintenanceMax: 2,
      level: 1,
      levelName: 'Insalubre',
      clean: 10,
      cleanMax: 20,
      floorsUnlocked: 1,
      floorsTotal: 4,
      nextLevel: { level: 2, reputation: 45, improvements: 1, haveReputation: 50, haveImprovements: 0, canUp: false },
      label: 'banal' as BuildingLabel,
      labelText: 'Ordinaire',
      security: 70,
      avgNoise: 0,
      netFlux: -2
    });
    expect(q('pane-immeuble').classList.contains('hidden')).toBe(false);
    expect(q('im-day').textContent).toContain('F/j');
    expect(q('im-apts').children.length).toBe(1);
    const aptRow = q('im-apts').children[0] as HTMLElement;
    expect(aptRow.textContent).toContain('A1');
    expect(aptRow.textContent).toContain('12'); // moral
    expect(aptRow.textContent).toContain('64'); // aimé
    expect(aptRow.classList.contains('low')).toBe(true); // moral 12 < 20
    expect((q('im-skills').children[0] as HTMLElement).textContent).toContain('niv. 1');
  });

  it('onglet immeuble : compteur d’entretien du jour « X/2 » (les tâches arrivent comme des quêtes)', () => {
    const baseVm = { apartments: [], areas: [], skills: [], level: 1, levelName: 'Insalubre', clean: 10, cleanMax: 20, floorsUnlocked: 1, floorsTotal: 4, nextLevel: null, label: 'banal' as BuildingLabel, labelText: 'Ordinaire', security: 70, avgNoise: 0, netFlux: 4 };
    ui.showImmeuble({ ...baseVm, maintenanceDone: 1, maintenanceMax: 2 });
    expect(q('im-maint').textContent).toContain('1/2');
    expect(q('im-maint').textContent).toContain('2'); // max affich\u00e9
    expect(q('im-level').textContent).toContain('Niveau 1');
    expect(q('im-clean-label').textContent).toContain('10 / 20');
    expect(q('im-next').textContent).toContain('Niveau max');
    expect(q('im-life').textContent).toContain('Ordinaire');
    ui.showImmeuble({ ...baseVm, maintenanceDone: 2, maintenanceMax: 2, label: 'delabre' as BuildingLabel, labelText: 'D\u00e9labr\u00e9', security: 30, avgNoise: 55 });
    expect(q('im-maint').textContent).toContain('2/2');
  });

  it('contrats : offres cliquables, contrat actif avec progression, état vide', () => {
    const c1: ContractData = {
      id: 'c1', title: 'Contrat c1', description: 'd', target: { type: 'quests', value: 2 },
      rewardMoney: 10, rewardReputation: 5, failReputation: -3
    };
    ui.showAgenda({ day: 1, phase: 'day', progress: 0, planning: [], overdue: [] }, []);
    ui.setContract({ offered: [c1], active: null });
    expect(q('ag-contract').querySelector('.contract-banner')!.textContent).toContain('Choisir un contrat (1 offre)');
    (q('ag-contract').querySelector('.contract-banner') as HTMLButtonElement).click();
    (q('ag-contract').querySelector('.contract-card.offer') as HTMLElement).click();
    expect(cb.onContractChoose).toHaveBeenCalledWith('c1');
    ui.setContract({ offered: [], active: { def: c1, progress: 1 } });
    expect(q('ag-contract').querySelector('.contract-progress')!.textContent).toBe('Progression : 1 / 2 · Fin : J3');
    ui.setContract({ offered: [], active: null });
    expect(q('ag-contract').textContent).toContain('Aucun contrat');
  });

  it('onglet indices : liste des indices + bouton révéler si autorisé ; fermeture loge', () => {
    ui.setClues(['Indice A'], true);
    ui.switchTab('clues');
    expect(q('pane-clues').classList.contains('hidden')).toBe(false);
    expect(q('cl-count').textContent).toBe('1');
    expect(q('cl-list').children.length).toBe(1);
    expect(q('cl-empty').classList.contains('hidden')).toBe(true);
    expect(q('btn-reveal-clue').classList.contains('hidden')).toBe(false);
    (q('btn-reveal-clue') as HTMLButtonElement).click();
    expect(cb.onRevealClue).toHaveBeenCalledTimes(1);
    (q('btn-lodge-investigate') as HTMLButtonElement).click();
    expect(cb.onMagnifier).toHaveBeenCalledTimes(1);
    ui.setClues([], false);
    ui.switchTab('clues');
    expect(q('cl-empty').classList.contains('hidden')).toBe(false);
    (q('btn-lodge-close') as HTMLButtonElement).click();
    expect(cb.onLodgeClose).toHaveBeenCalledTimes(1);
    ui.hideLodge();
    expect(ui.isLodgeOpen()).toBe(false);
    expect(q('lodge').classList.contains('hidden')).toBe(true);
  });

  it('onglets : clic sur un .ltab change de panneau ; badge concierge (plus de pilule PA dans le HUD)', () => {
    ui.showLodge('agenda');
    const tabs = root.querySelectorAll('.ltab');
    expect(tabs.length).toBe(5);
    (root.querySelector('.ltab[data-tab="immeuble"]') as HTMLButtonElement).click();
    expect(ui.openTab).toBe('immeuble');
    expect(q('pane-immeuble').classList.contains('hidden')).toBe(false);
    ui.refreshConciergeBadge(true);
    expect(q('concierge-badge').classList.contains('hidden')).toBe(false);
    expect(q('ap-pill')).toBeNull();
    expect(q('ap-val')).toBeNull();
  });
});

describe('TitleScreen', () => {
  it('build + init : boutons selon hasSave, callbacks, hide retire le DOM', () => {
    const tsRoot = document.createElement('div');
    document.body.appendChild(tsRoot);
    const ts = new TitleScreen();
    ts.build(tsRoot, { hasSave: true, best: 7, buildingName: 'Les Lilas' });
    expect(tsRoot.querySelector('#title')).not.toBeNull();
    expect(tsRoot.querySelector('#btn-continue')).not.toBeNull();
    expect(tsRoot.textContent).toContain('Record : 7 j');
    const cb = { onContinue: vi.fn(), onNewGame: vi.fn(), onSettings: vi.fn(), onAdmin: vi.fn() };
    ts.init(cb);
    (tsRoot.querySelector('#btn-continue') as HTMLElement).click();
    expect(cb.onContinue).toHaveBeenCalledTimes(1);
    const newGameBtn = tsRoot.querySelector('#btn-newgame') as HTMLElement;
    newGameBtn.click();
    expect(cb.onNewGame).not.toHaveBeenCalled();
    expect(newGameBtn.classList.contains('danger')).toBe(true);
    newGameBtn.click();
    expect(cb.onNewGame).toHaveBeenCalledTimes(1);
    (tsRoot.querySelector('#btn-tsettings') as HTMLElement).click();
    expect(cb.onSettings).toHaveBeenCalledTimes(1);
    (tsRoot.querySelector('#btn-tadmin') as HTMLElement).click();
    expect(cb.onAdmin).toHaveBeenCalledTimes(1);
    ts.hide();
    expect(tsRoot.querySelector('#title')).toBeNull();
    tsRoot.remove();
  });

  it('sans sauvegarde : pas de bouton Continuer', () => {
    const tsRoot = document.createElement('div');
    document.body.appendChild(tsRoot);
    new TitleScreen().build(tsRoot, { hasSave: false, best: 0, buildingName: 'Les Lilas' });
    expect(tsRoot.querySelector('#btn-continue')).toBeNull();
    expect(tsRoot.querySelector('#btn-newgame')).not.toBeNull();
    tsRoot.remove();
  });
});

describe('Tutorial', () => {
  const STEPS = tutorialJson as TutorialStepData[];

  it('parcours complet des étapes jusqu’à « Compris ! » qui marque le tuto comme fait', () => {
    expect(Tutorial.isDone()).toBe(false);
    const tutoRoot = document.createElement('div');
    document.body.appendChild(tutoRoot);
    const t = new Tutorial(tutoRoot, STEPS);
    t.start();
    const el = tutoRoot.querySelector('#tutorial') as HTMLElement;
    const title = () => (tutoRoot.querySelector('#tuto-title') as HTMLElement).textContent;
    expect(el.classList.contains('hidden')).toBe(false);
    expect(title()).toBe(STEPS[0].title);
    // navigation via les événements du jeu
    t.onSheetOpened(); // étape 0 -> 1
    expect(title()).toBe(STEPS[1].title);
    t.onMysteryQueued(); // étape <= 1 -> 2
    expect(title()).toBe(STEPS[2].title);
    // clics jusqu’au bout
    for (let i = 0; i < STEPS.length; i++) {
      (tutoRoot.querySelector('#tuto-next') as HTMLButtonElement).click();
    }
    expect(Tutorial.isDone()).toBe(true);
    expect(el.classList.contains('hidden')).toBe(true);
    t.onFirstQuest(); // tuto terminé => ignoré
    expect(el.classList.contains('hidden')).toBe(true);
    // start() ne réaffiche rien une fois terminé
    const t3 = new Tutorial(tutoRoot, STEPS);
    t3.start();
    expect(el.classList.contains('hidden')).toBe(true);
    t3.hide();
    tutoRoot.remove();
  });
});

describe('domHelpers', () => {
  it('deltaSpan : delta coloré si v != 0, span vide sinon ; tagSpan : tag positif', () => {
    const d = deltaSpan(5, '💰', false);
    expect(d.className).toContain('delta');
    expect(d.textContent).toContain('5');
    expect(deltaSpan(0, '💰', false).textContent).toBe('');
    const t = tagSpan('+1 confiance');
    expect(t.className).toBe('delta pos');
    expect(t.textContent).toBe('+1 confiance');
  });
});

describe('Chantier 10 — shell de la loge : onglets en bas, libellés, badges', () => {
  it('#lodge-tabs en fin de #lodge, 5 libellés + 5 micro-badges, contenu scrollable', () => {
    const lodge = q('lodge');
    const tabs = q('lodge-tabs');
    expect(tabs).not.toBeNull();
    expect(lodge.lastElementChild?.id).toBe('lodge-tabs'); // onglets en pied de panneau
    const content = lodge.querySelector('.lodge-content');
    expect(content).not.toBeNull(); // seul l'intérieur défile
    expect(content!.querySelectorAll('.lodge-pane').length).toBe(5);
    const labels = Array.from(tabs.querySelectorAll('.ltab-lbl')).map((l) => l.textContent);
    expect(labels).toEqual(['Agenda', 'Standard', 'Conseil', 'Immeuble', 'Indices']);
    expect(tabs.querySelectorAll('.ltab-badge').length).toBe(5);
  });

  it('refreshLodgeTabBadges : compteurs réels par onglet (appels, conseil, candidats, mystères)', () => {
    ui.refreshLodgeTabBadges({
      agenda: true,
      phone: 3,
      council: true,
      immeuble: 2,
      clues: 1
    });
    const badges = Array.from(q('lodge-tabs').querySelectorAll('.ltab-badge')) as HTMLElement[];
    expect(badges[0].classList.contains('hidden')).toBe(false); // agenda •
    expect(badges[1].textContent).toBe('3');
    expect(badges[2].textContent).toBe('!');
    expect(badges[3].textContent).toBe('2');
    expect(badges[4].textContent).toBe('1');
    ui.refreshLodgeTabBadges({ agenda: false, phone: 0, council: false, immeuble: 0, clues: 0 });
    for (const b of badges) expect(b.classList.contains('hidden')).toBe(true);
  });

describe('Chantier 11 \u2014 refonte des onglets de la loge', () => {
  it('Agenda : planning avant interventions, pilule statut du jour, pastille journ\u00e9e parfaite, pas de scroll-hint', () => {
    ui.showAgenda({ day: 1, phase: 'day', progress: 0.5, planning: planningWith(2), overdue: [] }, [item('q1')]);
    expect(root.querySelector('.ag-scroll-hint')).toBeNull();
    const agenda = q('agenda');
    const bannerEl = agenda.querySelector('#ag-contract') as HTMLElement;
    const planningEl = agenda.querySelector('#ag-planning') as HTMLElement;
    const specEl = agenda.querySelector('#ag-spec') as HTMLElement;
    expect(bannerEl.compareDocumentPosition(planningEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(planningEl.compareDocumentPosition(specEl) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(q('ag-day').textContent).toContain('planifi');
    expect(q('ag-perfect').textContent).toContain('Journ\u00e9e parfaite : 0/2');
    gm.resolvedToday = 2;
    ui.setAgendaData({ day: 1, phase: 'day', progress: 0.5, planning: planningWith(2), overdue: [] }, [item('q1')]);
    expect(q('ag-perfect').classList.contains('ok')).toBe(true);
    gm.resolvedToday = 1;
    gm.refusedToday = 1;
    ui.setAgendaData({ day: 1, phase: 'day', progress: 0.5, planning: planningWith(2), overdue: [] }, [item('q1')]);
    expect(q('ag-perfect').classList.contains('missed')).toBe(true);
  });

  it('Agenda : barre de progression du cr\u00e9neau actif \u00ab En cours \u00b7 reste Xh \u00bb', () => {
    const planning = planningWith(2);
    (planning[0].slots[2] as unknown as { current: boolean }).current = true; // Soir en cours
    ui.showAgenda({ day: 1, phase: 'day', progress: TimeSystem.progressAtHour(19.5), planning, overdue: [] }, [item('q1')]);
    const cur = q('ag-planning').querySelector('.ag-grid-cell.current') as HTMLElement;
    expect(cur.querySelector('.ag-cell-progress')).not.toBeNull();
    expect(cur.textContent).toContain('En cours');
    expect(cur.textContent).toContain('reste');
  });

  it('Immeuble : flux net dans la pilule, checklist 3 conditions, 4 mini-jauges zones, loyer + alerte par appartement', () => {
    ui.showImmeuble({
      apartments: [
        { label: 'A1', name: 'Lucas', status: 'present', trust: 2, morale: 55, liked: 55, hasQuest: false, rentPerDay: 4 },
        { label: 'A2', name: 'Macha', status: 'present', trust: 0, morale: 12, liked: 64, hasQuest: false, rentPerDay: 0 }
      ],
      areas: [
        { id: 'hall', name: 'Hall', condition: 85 },
        { id: 'paliers', name: 'Paliers', condition: 55 },
        { id: 'cave', name: 'Cave', condition: 25 },
        { id: 'toit', name: 'Toit', condition: 70 }
      ],
      skills: [], maintenanceDone: 0, maintenanceMax: 2, level: 1, levelName: 'Insalubre', clean: 64, cleanMax: 100,
      floorsUnlocked: 1, floorsTotal: 4,
      nextLevel: { level: 2, reputation: 45, improvements: 1, haveReputation: 50, haveImprovements: 0, canUp: false },
      label: 'banal' as BuildingLabel, labelText: 'Ordinaire', security: 60, avgNoise: 0, netFlux: 4
    });
    expect(q('im-day').textContent).toContain('+4 F/j');
    const checks = q('im-next').querySelectorAll('.im-check') as NodeListOf<HTMLElement>;
    expect(checks.length).toBe(3);
    expect(checks[0].textContent).toContain('R\u00e9putation : 50 / 45');
    expect(checks[0].classList.contains('done')).toBe(true);
    expect(checks[1].textContent).toContain('Am\u00e9liorations vot\u00e9es : 0 / 1');
    expect(checks[1].classList.contains('done')).toBe(false);
    expect(checks[2].textContent).toContain('Propret\u00e9');
    const zones = q('im-zones').querySelectorAll('.im-zone') as NodeListOf<HTMLElement>;
    expect(zones.length).toBe(4);
    expect(zones[0].classList.contains('ok')).toBe(true);
    expect(zones[1].classList.contains('warn')).toBe(true);
    expect(zones[2].classList.contains('low')).toBe(true);
    const rows = q('im-apts').querySelectorAll('.im-apt');
    expect(rows[0].textContent).toContain('+4 F/j');
    expect(rows[0].textContent).toContain('\ud83d\udd11'); // confiance >= 2
    expect(rows[0].querySelector('.im-apt-alert')).toBeNull();
    expect(rows[1].textContent).toContain('Impay\u00e9');
    expect(rows[1].querySelector('.im-apt-alert')).not.toBeNull();
  });

  it('Standard : lien \u00ab voir Agenda \u00bb, tarifs dynamiques, \u00ab Aucune panne \u00bb sans dol\u00e9ance', () => {
    ui.showPhone([item('fuite', { specialist: 'plombier', title: 'Fuite d\u2019eau' })]);
    expect(q('ph-quests')).toBeNull();
    expect(q('ph-spec-pending')).toBeNull();
    expect(q('ph-spec-link').textContent).toContain('Aucune intervention');
    gm.specialists = [{ kind: 'plombier', arrivalDay: 3 }];
    ui.switchTab('phone');
    expect(q('ph-spec-link').textContent).toContain('1 intervention');
    (q('ph-spec-link').querySelector('button.ph-spec-link') as HTMLButtonElement).click();
    expect(ui.openTab).toBe('agenda');
    ui.switchTab('phone');
    const plom = root.querySelector('.ph-spec-btn[data-kind="plombier"]') as HTMLButtonElement;
    expect(plom.textContent).toContain(CONFIG.specialistTiers.standard.cost + ' F');
    expect(plom.textContent).toMatch(/J\+\d/);
    const det = root.querySelector('.ph-spec-btn[data-kind="detective"]') as HTMLButtonElement;
    expect(det.disabled).toBe(true);
    expect(det.textContent).toContain('Aucune panne');
  });

  it('Conseil : barre de chances d\u2019adoption + mise en valeur des am\u00e9liorations', () => {
    const p1: CouncilProposalData = { id: 'p1', kind: 'improvement', title: 'R\u00e9nover le hall', description: 'd', cost: 10, reputation: 1, moneyPerDay: 0, calm: false, trustAll: 0, accepted: 'ok', rejected: 'ko' };
    ui.showCouncil({
      day: 4, nextMeetingDay: 8, meetingActive: true, money: 50, proposals: [p1], rules: [], improvements: [],
      odds: { total: 74, rep: 20, trust: 12, bloc: 6 }
    });
    expect(q('cs-odds').classList.contains('hidden')).toBe(false);
    expect(q('cs-odds').textContent).toContain('Chances d\u2019adoption : 74 %');
    expect(q('cs-odds').textContent).toContain('R\u00e9p. +20 %');
    expect(q('cs-odds').textContent).toContain('Confiance +12 %');
    const row = q('cs-proposals').querySelector('.cs-row') as HTMLElement;
    expect(row.classList.contains('cs-row-improvement')).toBe(true);
  });

  it('Indices : CTA masqu\u00e9 \u00e0 0 myst\u00e8re, ligne sobre + cooldown', () => {
    ui.setClues(['Indice A'], true, { pendingMysteries: 2 });
    expect(q('inv-lodge-wrap').classList.contains('hidden')).toBe(false);
    expect(q('cl-none').classList.contains('hidden')).toBe(true);
    ui.setClues([], false, { pendingMysteries: 0, cooldownDays: 2 });
    expect(q('inv-lodge-wrap').classList.contains('hidden')).toBe(true);
    expect(q('cl-none').classList.contains('hidden')).toBe(false);
    expect(q('cl-none').textContent).toContain('Aucun myst\u00e8re en attente');
    expect(q('cl-none').textContent).toContain('J+2');
  });
});
});
