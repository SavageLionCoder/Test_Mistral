// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { UI } from '../src/ui/UI';
import { GameManager } from '../src/core/GameManager';
import type { UICallbacks } from '../src/ui/viewModels';
import type { PendingQuest } from '../src/systems/QuestSystem';
import type { QuestData } from '../src/core/types';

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
    onChoice: vi.fn(), onInvestigate: vi.fn(), onDismissSheet: vi.fn(), onSuspect: vi.fn(), onClue: vi.fn(),
    onSpeed: vi.fn(), onMagnifier: vi.fn(), onRestart: vi.fn(), onQuitToTitle: vi.fn(), onResume: vi.fn(),
    onPauseMenuOpen: vi.fn(), onSettingsChanged: vi.fn(), onConcierge: vi.fn(), onPostpone: vi.fn(),
    onContractChoose: vi.fn(), onRound: vi.fn(), onCallSpecialist: vi.fn(), onTakeLoan: vi.fn(),
    onRevealClue: vi.fn(), onCouncilPropose: vi.fn(), onLodgeClose: vi.fn(), onLodgeOpen: vi.fn(),
    onCancelInvestigation: vi.fn(), onPlan: vi.fn(), onSchedulePick: vi.fn(), onPlannerClose: vi.fn(), onUnschedule: vi.fn(),
    onSelfDone: vi.fn(), onRefuse: vi.fn(), onAdmin: vi.fn(), onAdminClose: vi.fn()
  };
}

const quest = (id: string, extra: Partial<QuestData> = {}): QuestData => ({
  id,
  title: 'Quête ' + id,
  description: 'desc ' + id,
  residentId: 'r1',
  mystery: false,
  caseId: '',
  urgence: 2,
  ap: 1,
  choices: [{ label: 'Choix A', money: 5, reputation: 2, result: 'ok A' }],
  ...extra
});

const pending = (data: QuestData, withApt = true, extra: Partial<PendingQuest> = {}): PendingQuest => ({
  data,
  apartment: withApt
    ? ({ index: 0, resident: { id: 'r1', name: 'Lucas', color: '#ff0000', lore: 'Lore', tone: 'comique', occupation: { title: 'Boulanger' } } } as any)
    : null,
  cardEl: null,
  bubbleEl: null,
  ...extra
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
  gm.morale = { r1: 80 };
  gm.liked = { r1: 60 };
  gm.life.residents.r1 = { rest: 75, career: 1, warnings: 2, infested: true, shadyVisits: 1 };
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

describe('SheetView — branches de showSheet (PR #45)', () => {
  it('fiche avec résident : ligne de vie lifesim (icônes SVG + repos/carrière/drapeaux) + métier', () => {
    ui.showSheet(pending(quest('q1')), 'Lucas');
    const life = q('sh-life').textContent!;
    expect(q('sh-life').querySelectorAll('svg').length).toBeGreaterThanOrEqual(4);
    expect(life).toContain('Boulanger');
    expect(life).toContain('repos 75');
    expect(life).toContain('infesté');
    expect(life).toContain('×2');
    // jauges moral/amitié de la fiche
    expect(q('sh-morale-val').textContent).toContain('80');
    expect(q('sh-liked-val').textContent).toContain('60');
  });

  it('fiche sans résident (quête du pool) : sh-life vide, portrait de repli', () => {
    ui.showSheet(pending(quest('pq', { residentId: 'nina' }), false), 'Nina');
    expect(q('sh-life').textContent).toBe('');
    expect((q('sh-portrait') as HTMLElement).style.borderColor).toBe('rgb(244, 197, 99)'); // #f4c563 repli
    expect(q('sh-name').textContent).toBe('Nina');
  });

  it('bouton postpone : variantes maintenance / déjà reportée / médiation niv.3', () => {
    // tâche d'entretien => reportable même sans confiance
    const pm = pending(quest('m1', { maintenance: 'm1' }));
    ui.showSheet(pm, 'Lucas');
    const btn = q('btn-postpone') as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    expect(btn.title).toContain('tâche');
    // déjà reportée => désactivé
    ui.showSheet(pending(quest('q2'), true, { postponed: true }), 'Lucas');
    expect((q('btn-postpone') as HTMLButtonElement).disabled).toBe(true);
    expect((q('btn-postpone') as HTMLButtonElement).title).toBe('Déjà reportée');
    // Médiateur niv. 3 (xp >= 20) => reportable sans confiance
    gm.skills.mediation = 20;
    ui.showSheet(pending(quest('q3')), 'Lucas');
    expect((q('btn-postpone') as HTMLButtonElement).disabled).toBe(false);
    expect((q('btn-postpone') as HTMLButtonElement).title).toContain('lendemain');
    // sinon (confiance 0, pas médiation) => désactivé avec explication
    gm.skills.mediation = 0;
    ui.showSheet(pending(quest('q4')), 'Lucas');
    expect((q('btn-postpone') as HTMLButtonElement).disabled).toBe(true);
    expect((q('btn-postpone') as HTMLButtonElement).title).toContain('Impossible');
  });

  it('bouton planifier : affiche les heures de la quête ; quête spécialiste => bouton « le faire moi-même »', () => {
    ui.showSheet(pending(quest('q1', { hours: 3 })), 'Lucas');
    expect(q('btn-plan').textContent).toContain('3h');
    expect((q('btn-selfdone') as HTMLButtonElement).classList.contains('hidden')).toBe(true); // pas spécialiste
    const ps = pending(quest('q5', { specialist: 'plombier', hours: 2 }));
    ui.showSheet(ps, 'Lucas');
    const selfBtn = q('btn-selfdone') as HTMLButtonElement;
    expect(selfBtn.classList.contains('hidden')).toBe(false);
    expect(selfBtn.textContent).toContain('moi-même');
    selfBtn.click();
    expect(cb.onSelfDone).toHaveBeenCalledWith(ps);
    // mystère avec spécialiste => pas de bouton selfdone
    ui.showSheet(pending(quest('myst', { mystery: true, caseId: 'c1', specialist: 'plombier' })), 'Lucas');
    expect((q('btn-selfdone') as HTMLButtonElement).classList.contains('hidden')).toBe(true);
    // quête déjà planifiée dans le futur => btn-plan désactivé
    gm.day = 3;
    gm.schedule = [{ questId: 'q1', day: 4, slot: 'matin', hours: 1, receivedDay: 3 }];
    ui.showSheet(pending(quest('q1', { hours: 1 })), 'Lucas');
    expect((q('btn-plan') as HTMLButtonElement).disabled).toBe(true);
    expect(q('sh-meta').textContent).toContain('planifiée J4');
    // quête en retard => btn-plan actif avec libellé Replanifier
    gm.schedule = [{ questId: 'q1', day: 1, slot: 'matin', hours: 1, receivedDay: 1 }];
    ui.showSheet(pending(quest('q1', { hours: 1 })), 'Lucas');
    expect((q('btn-plan') as HTMLButtonElement).disabled).toBe(false);
    expect(q('btn-plan').textContent).toContain('Replanifier');
    expect(q('sh-meta').textContent).toContain('en retard');
  });

  it('fiche mystère : meta « PA (enquête) », aucun choix rendu, bouton enquête visible', () => {
    ui.showSheet(pending(quest('myst', { mystery: true, caseId: 'c1', ap: 3, choices: [{ label: 'X', money: 0, reputation: 0, result: 'r' }] })), 'Lucas');
    expect(q('sh-meta').textContent).toContain('3 PA (enquête)');
    expect(q('sh-choices').children.length).toBe(0); // choix masqués sur un mystère
    expect(q('btn-validate').classList.contains('hidden')).toBe(true);
    expect(q('btn-investigate').classList.contains('hidden')).toBe(false);
  });
});
