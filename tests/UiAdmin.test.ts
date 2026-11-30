// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { UI } from '../src/ui/UI';
import { GameManager } from '../src/core/GameManager';
import { AdminStats } from '../src/core/AdminStats';
import type { AdminData, AdminSnapshot } from '../src/core/AdminStats';
import { TitleScreen } from '../src/ui/TitleScreen';
import { titleHtml } from '../src/ui/ux';
import type { UICallbacks } from '../src/ui/viewModels';
import type {
  CaseData,
  CommonAreaData,
  ContractData,
  CouncilProposalData,
  MaintenanceTaskData,
  QuestData,
  ResidentData,
  SkillTrackData
} from '../src/core/types';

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
    onRound: vi.fn(),
    onCallSpecialist: vi.fn(),
    onTakeLoan: vi.fn(),
    onRevealClue: vi.fn(),
    onCouncilPropose: vi.fn(),
    onLodgeClose: vi.fn(),
    onLodgeOpen: vi.fn(),
    onCancelInvestigation: vi.fn(),
    onAdmin: vi.fn(),
    onAdminClose: vi.fn()
  };
}

const residents: ResidentData[] = [
  { id: 'r1', name: 'Mme Dubois', color: '#fff', apartment: 0 },
  { id: 'r2', name: 'Lucas', color: '#fff', apartment: 1 }
];
const quests: QuestData[] = [
  { id: 'q1', title: 'Fuite', description: 'd', residentId: 'r1', mystery: false, caseId: '', urgence: 3, choices: [] },
  { id: 'q2', title: 'Colis volé', description: 'd', residentId: 'r2', mystery: true, caseId: 'c1', when: 'night', chain: 'arc1', part: 2, parts: 5, choices: [] }
];
const proposals: CouncilProposalData[] = [
  { id: 'p1', kind: 'rule', title: 'Règle calme', description: 'd', cost: 10, reputation: 2, moneyPerDay: 0, calm: true, trustAll: 1, accepted: 'a', rejected: 'r' },
  { id: 'p2', kind: 'improvement', title: 'LED', description: 'd', cost: 15, reputation: 4, moneyPerDay: 1, calm: false, trustAll: 0, accepted: 'a', rejected: 'r' }
];
const data: AdminData = {
  buildingName: 'Les Lilas',
  columns: 2,
  quests,
  residents,
  cases: [{ id: 'c1', questId: 'q2', briefing: 'b', clues: ['a', 'b', 'c'], suspects: ['r1', 'r2', 'r3'], correct: 0, success: 's', fail: 'f', money: 10, reputation: 8 } as CaseData],
  councilProposals: proposals,
  commonAreas: [{ id: 'hall', name: 'Hall', condition: 80 } as CommonAreaData, { id: 'cave', name: 'Cave', condition: 20 } as CommonAreaData],
  contracts: [{ id: 'ct1', title: 'Contrat 1', description: 'd', target: { type: 'quests', value: 3 }, rewardMoney: 10, rewardReputation: 2, failReputation: 1 } as ContractData],
  skills: [{ id: 'bricolage', name: 'Bricolage', icon: '🔧', levels: [{ xp: 5, label: 'Bricoleur' }] } as SkillTrackData],
  maintenance: [{ id: 'm1', icon: '🚿', name: 'Fuite cave', description: 'd', areaId: 'cave', ap: 1, money: 0, restore: 30, xp: 1 } as MaintenanceTaskData],
  queueIds: ['q2'],
  blocBonus: 1
};

function snap(over: Partial<AdminSnapshot> = {}): AdminSnapshot {
  return {
    money: 12,
    reputation: 50,
    day: 7,
    questsResolved: 9,
    investigationsResolved: 2,
    actionPoints: 2,
    commonAreas: { hall: 80, cave: 20 },
    trust: { r1: 2, r2: -1 },
    council: { lastMeetingDay: 0, owned: ['p1'], meetingsHeld: 1 },
    clues: ['indice x'],
    skills: { bricolage: 6, mediation: 0, enquete: 0 },
    loan: null,
    apartments: {},
    contractOffered: ['ct1'],
    contractActiveId: null,
    alliances: { 'r1|r2': 2 },
    specialists: [{ kind: 'plombier', arrivalDay: 8, tier: 'eco', questId: 'q1' }],
    questSpawnedOn: { q1: 7 },
    arcsStarted: [],
    best: 5,
    speed: 1,
    gameOver: false,
    ...over
  };
}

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

describe('AdminView (panneau admin)', () => {
  it('showAdmin : overlay ouvert, onglet jauges par défaut, toutes les jauges rendues', () => {
    const vm = AdminStats.build(snap(), data);
    ui.showAdmin(vm);
    expect(ui.isAdminOpen()).toBe(true);
    expect(q('admin').classList.contains('hidden')).toBe(false);
    expect(q('admin-backdrop').classList.contains('hidden')).toBe(false);
    expect(q('adm-gauges').classList.contains('hidden')).toBe(false);
    expect(q('adm-quests').classList.contains('hidden')).toBe(true);
    expect(q('adm-gauges').querySelectorAll('.adm-gauge').length).toBe(vm.gauges.length);
    expect(q('adm-meta').textContent).toContain('Les Lilas');
    expect(q('adm-meta').textContent).toContain('J7');
    const moneyRow = Array.from(q('adm-gauges').querySelectorAll('.adm-gauge')).find((r) => r.textContent!.includes('Argent')) as HTMLElement;
    expect(moneyRow.classList.contains('critical')).toBe(true); // 12 < 20
    expect(moneyRow.querySelector('.adm-gauge-value')!.textContent).toBe('12');
  });

  it('switchAdminTab : un seul panneau visible à la fois', () => {
    ui.showAdmin(AdminStats.build(snap(), data));
    ui.switchAdminTab('quests');
    expect(q('adm-quests').classList.contains('hidden')).toBe(false);
    expect(q('adm-gauges').classList.contains('hidden')).toBe(true);
    const tabs = Array.from(q('admin-tabs').querySelectorAll('.atab'));
    expect((tabs.find((t) => (t as HTMLElement).dataset.tab === 'quests') as HTMLElement).classList.contains('active')).toBe(true);
    // onglet quêtes : toutes les quêtes rendues avec badges d'état
    const rows = q('adm-quests').querySelectorAll('.adm-row');
    expect(rows.length).toBe(2);
    expect(rows[1].textContent).toContain('Colis volé');
    expect(rows[1].textContent).toContain('📥 en file');
    expect(rows[0].textContent).toContain('📅 sortie aujourd’hui');
    ui.switchAdminTab('council');
    expect(q('adm-council').classList.contains('hidden')).toBe(false);
    ui.switchAdminTab('misc');
    expect(q('adm-misc').classList.contains('hidden')).toBe(false);
    expect(q('adm-council').classList.contains('hidden')).toBe(true);
  });

  it('onglet conseil : résumé de la réunion + propositions avec état adopté', () => {
    ui.showAdmin(AdminStats.build(snap({ day: 8 }), data));
    ui.switchAdminTab('council');
    const summary = q('adm-council').querySelector('.adm-council-summary') as HTMLElement;
    expect(summary.classList.contains('due')).toBe(true); // J8 (jour de conseil), dernière réunion J0
    expect(summary.textContent).toContain('EN ATTENTE (J8)');
    expect(summary.textContent).toContain('réunions tenues : 1');
    expect(summary.textContent).toContain('62 %'); // chance de vote
    // hors réunion : prochaine réunion affichée
    ui.showAdmin(AdminStats.build(snap({ day: 8, council: { lastMeetingDay: 8, owned: ['p1'], meetingsHeld: 1 } }), data));
    ui.switchAdminTab('council');
    const summary2 = q('adm-council').querySelector('.adm-council-summary') as HTMLElement;
    expect(summary2.classList.contains('due')).toBe(false);
    expect(summary2.textContent).toContain('Prochaine réunion : J12');
    const rows = q('adm-council').querySelectorAll('.adm-row.council');
    expect(rows.length).toBe(2);
    const p1 = rows[0] as HTMLElement;
    expect(p1.classList.contains('owned')).toBe(true);
    expect(p1.textContent).toContain('adoptée');
    expect((rows[1] as HTMLElement).classList.contains('owned')).toBe(false);
    expect(q('adm-council').textContent).toContain('Règles en vigueur (1)');
    expect(q('adm-council').textContent).toContain('Améliorations réalisées (0)');
  });

  it('onglet autres : résidents, zones, spécialistes, contrat, compétences, cas, alliances, crédit, entretiens', () => {
    ui.showAdmin(AdminStats.build(snap(), data));
    ui.switchAdminTab('misc');
    const txt = q('adm-misc').textContent!;
    expect(txt).toContain('Résidents (2)');
    expect(txt).toContain('Mme Dubois');
    expect(txt).toContain('Très satisfait');
    expect(txt).toContain('Parties communes (2)');
    expect(txt).toContain('Hall (80)');
    expect(txt).toContain('Cave (20) ⚠️');
    expect(txt).toContain('Spécialistes prévus (1)');
    expect(txt).toContain('J8');
    expect(txt).toContain('Aucun contrat actif');
    expect(txt).toContain('Propositions : ct1');
    expect(txt).toContain('Compétences (1)');
    expect(txt).toContain('niv. 1');
    expect(txt).toContain('Cas d’enquête (1)');
    expect(txt).toContain('Indices (1)');
    expect(txt).toContain('indice x');
    expect(txt).toContain('Alliances (1)');
    expect(txt).toContain('r1 ↔ r2 : +2');
    expect(txt).toContain('Aucun crédit en cours');
    expect(txt).toContain('Tâches d’entretien (1)');
  });

  it('fermeture : bouton ✕ et backdrop appellent onAdminClose ; hideAdmin referme', () => {
    ui.showAdmin(AdminStats.build(snap(), data));
    (q('btn-admin-close') as HTMLButtonElement).click();
    expect(cb.onAdminClose).toHaveBeenCalledTimes(1);
    ui.showAdmin(AdminStats.build(snap(), data));
    (q('admin-backdrop') as HTMLElement).click();
    expect(cb.onAdminClose).toHaveBeenCalledTimes(2);
    ui.showAdmin(AdminStats.build(snap(), data));
    ui.hideAdmin();
    expect(ui.isAdminOpen()).toBe(false);
    expect(q('admin').classList.contains('hidden')).toBe(true);
  });
});

describe('Accès admin depuis le menu', () => {
  it('titleHtml : bouton 🛠️ Admin présent dans le menu titre', () => {
    const html = titleHtml({ hasSave: true, best: 5, buildingName: 'Les Lilas' }, 'logo.png');
    expect(html).toContain('id="btn-tadmin"');
    expect(html).toContain('🛠️ Admin');
  });

  it('TitleScreen : clic sur #btn-tadmin déclenche onAdmin', () => {
    const t = new TitleScreen();
    t.build(root, { hasSave: false, best: 0, buildingName: 'Les Lilas' });
    const calls = { onContinue: vi.fn(), onNewGame: vi.fn(), onSettings: vi.fn(), onAdmin: vi.fn() };
    t.init(calls);
    (q('btn-tadmin') as HTMLButtonElement).click();
    expect(calls.onAdmin).toHaveBeenCalledTimes(1);
    expect(calls.onNewGame).not.toHaveBeenCalled();
    t.hide();
    expect(root.querySelector('#title')).toBeNull();
  });

  it('menu pause : le bouton 🛠️ Admin déclenche onAdmin', () => {
    (q('btn-admin-pause') as HTMLButtonElement).click();
    expect(cb.onAdmin).toHaveBeenCalledTimes(1);
  });
});
