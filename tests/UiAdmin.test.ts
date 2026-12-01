// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { UI } from '../src/ui/UI';
import { GameManager } from '../src/core/GameManager';
import { CONFIG } from '../src/core/GameConfig';
import { AdminStats } from '../src/core/AdminStats';
import type { AdminData, AdminSnapshot } from '../src/core/AdminStats';
import { TitleScreen } from '../src/ui/TitleScreen';
import { titleHtml } from '../src/ui/ux';
import type { UICallbacks } from '../src/ui/viewModels';
import type {LifeSave, 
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
    onPlan: vi.fn(),
    onSchedulePick: vi.fn(), onPlannerClose: vi.fn(),
    onUnschedule: vi.fn(),
    onSelfDone: vi.fn(),
    onRefuse: vi.fn(),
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
  { id: 'p2', kind: 'improvement', title: 'LED', description: 'd', cost: 15, reputation: 4, moneyPerDay: 1, calm: false, trustAll: 0, sponsor: 'r1', accepted: 'a', rejected: 'r' }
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
  floors: 4,
  poolResidents: [{ id: 'nina', name: 'Nina', color: '#fff', apartment: -1, tone: 'comique' }],
  poolResidentQuests: [{ id: 'nina_v1', title: 'Post viral', description: 'd', residentId: 'nina', mystery: false, caseId: '', urgence: 1, ap: 1, choices: [] }],
  queue: [{ id: 'q2', title: 'Colis volé', who: 'Lucas', apartment: '0B', mystery: true, urgent: false, criticality: 0.3, postponed: false }],
  phase: 'day',
  dayProgress: 0.5,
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
    contractOffered: ['ct1'],
    contractActive: null,
    alliances: { 'r1|r2': 2 },
    specialists: [{ kind: 'plombier', arrivalDay: 8, tier: 'eco', questId: 'q1' }],
    questSpawnedOn: { q1: 7 },
    arcsStarted: [],
    arcToday: {},
    morale: { r1: 80, r2: 10 },
    liked: { r1: 55, r2: 0 },
    maintenanceDoneToday: 1,
    freeSkillUsedDay: 0,
    buildingLevel: 2,
    cleanliness: 30,
    schedule: [],
    paused: true,
    best: 5,
    speed: 1,
    gameOver: false,
    apartments: { '1': { status: 'vacation', daysLeft: 2 } },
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

  it('onglet admin planning : grille jours x cr\u00e9neaux + entr\u00e9e planifi\u00e9e + jauge emploi du temps', () => {
    const vm = AdminStats.build(snap({ schedule: [{ questId: 'q2', day: 8, slot: 'matin', hours: 2, receivedDay: 7 }] }), { ...data, schedule: [{ questId: 'q2', day: 8, slot: 'matin', hours: 2, receivedDay: 7 }] });
    ui.showAdmin(vm);
    ui.switchAdminTab('planning');
    expect(q('adm-planning').classList.contains('hidden')).toBe(false);
    expect(q('adm-gauges').classList.contains('hidden')).toBe(true);
    expect(q('adm-planning').textContent).toContain('Emploi du temps');
    expect(q('adm-planning').querySelectorAll('.adm-grid-row').length).toBe(1 + CONFIG.planningSlots.length);
    expect(q('adm-planning').textContent).toContain('Colis vol\u00e9');
    const g = vm.gauges.find((x) => x.id === 'planning')!;
    expect(g).toBeDefined();
  });

  it('switchAdminTab : un seul panneau visible à la fois', () => {
    ui.showAdmin(AdminStats.build(snap(), data));
    ui.switchAdminTab('quests');
    expect(q('adm-quests').classList.contains('hidden')).toBe(false);
    expect(q('adm-gauges').classList.contains('hidden')).toBe(true);
    const tabs = Array.from(q('admin-tabs').querySelectorAll('.atab'));
    expect((tabs.find((t) => (t as HTMLElement).dataset.tab === 'quests') as HTMLElement).classList.contains('active')).toBe(true);
    // file d'attente détaillée en tête, puis catalogue + quêtes du pool
    const queueRows = q('adm-quests').querySelectorAll('.adm-queue-row');
    expect(queueRows.length).toBe(1);
    expect(queueRows[0].textContent).toContain('#1 Colis volé');
    expect(queueRows[0].textContent).toContain('0B · Lucas');
    const rows = q('adm-quests').querySelectorAll('.adm-row:not(.adm-queue-row)');
    expect(rows.length).toBe(3); // 2 catalogue + 1 pool
    expect(rows[1].textContent).toContain('Colis volé');
    expect(rows[1].textContent).toContain('📥 en file');
    expect(rows[0].textContent).toContain('📅 sortie aujourd’hui');
    expect(rows[2].textContent).toContain('Nina');
    expect(rows[2].textContent).toContain('pool');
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
    expect(summary2.textContent).toContain('prochaine : J12');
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

  it('onglet personnages : fiches avec habite l’immeuble oui/non et toutes les infos relatives', () => {
    ui.showAdmin(AdminStats.build(snap(), data));
    ui.switchAdminTab('characters');
    expect(q('adm-characters').classList.contains('hidden')).toBe(false);
    expect(q('adm-gauges').classList.contains('hidden')).toBe(true);
    const txt = q('adm-characters').textContent!;
    expect(txt).toContain('Personnages (3)');
    expect(txt).toContain('2 habitent l’immeuble');
    expect(txt).toContain('1 hors de l’immeuble');
    expect(txt).toContain('habite l’immeuble · 0A');
    expect(txt).toContain('habite l’immeuble · 0B');
    expect(txt).toContain('n’habite pas l’immeuble (pool)');
    expect(txt).toContain('Mme Dubois');
    expect(txt).toContain('Nina');
    expect(txt).toContain('en vacances'); // statut de l’appartement 1 (r2)
    expect(txt).toContain('2 j restant(s)');
    expect(txt).toContain('Quêtes liées (1)');
    expect(txt).toContain('Partie 2/5 · Colis volé');
    expect(txt).toContain('📥 en file');
    expect(txt).toContain('détesté'); // r2 aimé = 0
    expect(txt).toContain('exclusion au prochain conseil');
    expect(txt).toContain('porte « LED »'); // proposition portée par r1
    expect(txt).toContain('suspect dans c1');
    const cards = q('adm-characters').querySelectorAll('.adm-char');
    expect(cards.length).toBe(3);
    expect((cards[2] as HTMLElement).classList.contains('pool')).toBe(true);
    expect((cards[0] as HTMLElement).classList.contains('pool')).toBe(false);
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
  it('titleHtml : bouton Admin avec icône SVG présent dans le menu titre', () => {
    const html = titleHtml({ hasSave: true, best: 5, buildingName: 'Les Lilas' }, 'logo.png');
    expect(html).toContain('id="btn-tadmin"');
    expect(html).toContain('Admin');
    expect(html).toContain('<svg');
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

  it('menu pause : le bouton Admin déclenche onAdmin', () => {
    (q('btn-admin-pause') as HTMLButtonElement).click();
    expect(cb.onAdmin).toHaveBeenCalledTimes(1);
  });
});

describe('AdminView — nouveaux éléments (morale/amitié, pool, file détaillée, conseil J+4)', () => {
  it('meta : phase du jour, progression, icône SVG pause', () => {
    ui.showAdmin(AdminStats.build(snap(), data));
    const meta = q('adm-meta').textContent!;
    expect(meta).toContain('Journée'); // phase 'day'
    expect(meta).toContain('50 %'); // dayProgress 0.5
    expect(meta).toContain('18h00'); // horloge 24h : p=0.5 -> 18h (TimeSystem.hourAt)
    expect(q('adm-meta').querySelectorAll('svg').length).toBeGreaterThanOrEqual(4); // building + trophy + pause + phase
  });

  it('onglet jauges : entretien du jour + moral moyen + amitié moyenne (critiques)', () => {
    ui.showAdmin(AdminStats.build(snap(), data));
    const txt = q('adm-gauges').textContent!;
    expect(txt).toContain('Entretien traité aujourd’hui');
    expect(txt).toContain('1/2');
    expect(txt).toContain('Moral moyen des voisins');
    expect(txt).toContain('45'); // (80 + 10) / 2
    expect(txt).toContain('Amitié moyenne');
    expect(txt).toContain('28'); // (55 + 0) / 2 arrondi
    const moraleRow = Array.from(q('adm-gauges').querySelectorAll('.adm-gauge')).find((r) => r.textContent!.includes('Moral moyen')) as HTMLElement;
    expect(moraleRow.classList.contains('critical')).toBe(true); // min 10 < 20
  });

  it('onglet quêtes : en-tête file/catalogue/pool/arcs + section quêtes du pool', () => {
    ui.showAdmin(AdminStats.build(snap(), data));
    ui.switchAdminTab('quests');
    const txt = q('adm-quests').textContent!;
    expect(txt).toContain('File d’attente (1)');
    expect(txt).toContain('catalogue principal (2)');
    expect(txt).toContain('quêtes du pool (1)');
    expect(txt).toContain('Quêtes du pool — résidents arrivants (1)');
    expect(txt).toContain('Post viral');
  });

  it('onglet conseil : intervalle J+4, sponsor, exclusion d’un voisin détesté', () => {
    ui.showAdmin(AdminStats.build(snap({ day: 8 }), data));
    ui.switchAdminTab('council');
    let txt = q('adm-council').textContent!;
    expect(txt).toContain('EN ATTENTE (J8)');
    expect(txt).toContain('portée par Mme Dubois'); // sponsor de p2
    expect(txt).toContain('Lucas est détesté de tous (amitié 0)');
    expect(txt).toContain('exclusion passe au vote');
    // hors réunion : l'intervalle (tous les 4 jours) et la prochaine date sont affichés
    ui.showAdmin(AdminStats.build(snap({ day: 8, council: { lastMeetingDay: 8, owned: ['p1'], meetingsHeld: 1 } }), data));
    ui.switchAdminTab('council');
    txt = q('adm-council').textContent!;
    expect(txt).toContain('tous les 4 jours');
    expect(txt).toContain('prochaine : J12');
  });

  it('onglet autres : grille des 8 appartements + mini-jauges moral/amitié + pool + entretien du jour', () => {
    ui.showAdmin(AdminStats.build(snap(), data));
    ui.switchAdminTab('misc');
    const txt = q('adm-misc').textContent!;
    expect(txt).toContain('Appartements (8)');
    expect(txt).toContain('0B · Lucas');
    expect(txt).toContain('2 j restant(s)');
    expect(txt).toContain('😊 moral 10 — Au fond du gouffre');
    expect(txt).toContain('🫶 aimé 0 — Détesté');
    expect(txt).toContain('Pool de résidents (1)');
    expect(txt).toContain('📦 Nina');
    expect(txt).toContain('Entretien du jour : 1/2 tâches traitées');
    const rows = q('adm-misc').querySelectorAll('.adm-row.apt');
    expect(rows.length).toBe(8);
    expect((Array.from(rows).find((r) => r.textContent!.includes('0B')) as HTMLElement).className).toContain('vacation');
  });
});


describe('AdminView — lifesim & travaux visuels (PR #42/#43)', () => {
  it('jauges lifesim + tag 🔨 travaux + ligne de vie des personnages', () => {
    const life: LifeSave = { residents: { r1: { rest: 80, career: 0, warnings: 0, infested: false, shadyVisits: 1 } }, building: { label: 'soigne', score: 75, security: 80, noise: {} } };
    const workP: CouncilProposalData = { id: 'w1', kind: 'improvement', title: 'Rénovation escalier', description: 'd', cost: 20, reputation: 3, moneyPerDay: 0, calm: false, trustAll: 0, accepted: 'a', rejected: 'r', work: { element: 'escalier', level: 2, asset: 'stair_lvl2' } };
    ui.showAdmin(AdminStats.build(
      snap({ life, council: { lastMeetingDay: 0, owned: ['p1', 'w1'], meetingsHeld: 1 } }),
      { ...data, life, councilProposals: [...proposals, workP] }
    ));
    const gauges = q('adm-gauges').textContent!;
    expect(gauges).toContain('Sécurité');
    expect(gauges).toContain('Bruit moyen');
    expect(gauges).toContain('Label de l’immeuble');
    expect(q('adm-council').textContent).toContain('Escalier niv.2');
    expect(q('adm-characters').textContent).toContain('repos 80');
    expect(q('adm-characters').textContent).toContain('🥷 visites ×1');
  });
});
