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
    onContractChoose: vi.fn(), onCallSpecialist: vi.fn(), onTakeLoan: vi.fn(),
    onRevealClue: vi.fn(), onCouncilPropose: vi.fn(), onLodgeClose: vi.fn(), onLodgeOpen: vi.fn(),
    onCancelInvestigation: vi.fn(), onPlan: vi.fn(), onSchedulePick: vi.fn(), onPlannerClose: vi.fn(),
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

  it('bouton planifier : affiche les heures ; « Le faire moi-même » en option radio ; futur désactivé, retard replanifiable', () => {
    ui.showSheet(pending(quest('q1', { hours: 3 })), 'Lucas');
    expect(q('btn-plan').textContent).toContain('3h');
    expect(q('sh-choices').querySelector('input[value="__selfdone__"]')).toBeNull();
    const ps = pending(quest('q5', { specialist: 'plombier', hours: 2 }));
    ui.showSheet(ps, 'Lucas');
    const selfRadio = q('sh-choices').querySelector('input[value="__selfdone__"]') as HTMLInputElement;
    expect(selfRadio).not.toBeNull();
    expect(selfRadio.closest('.choice')?.textContent).toContain('-50 % réputation');
    selfRadio.click();
    (q('btn-plan') as HTMLButtonElement).click();
    expect(ps.selfDone).toBe(true);
    expect(cb.onPlan).toHaveBeenCalledWith(ps);
    // mystère avec spécialiste => pas d'option selfdone
    ui.showSheet(pending(quest('myst', { mystery: true, caseId: 'c1', specialist: 'plombier' })), 'Lucas');
    expect(q('sh-choices').querySelector('input[value="__selfdone__"]')).toBeNull();
    // quête déjà planifiée (futur ou retard) => radios désactivés, btn-plan verrouillé, btn-refuse caché
    gm.day = 3;
    gm.schedule = [{ questId: 'q1', day: 4, slot: 'matin', hours: 1, receivedDay: 3, choiceIndex: 0 }];
    ui.showSheet(pending(quest('q1', { hours: 1 })), 'Lucas');
    expect((q('btn-plan') as HTMLButtonElement).disabled).toBe(true);
    expect(q('btn-plan').textContent).toContain('verrouillée');
    expect(q('btn-refuse').classList.contains('hidden')).toBe(true);
    expect((q('sh-choices').querySelector('input[type="radio"]') as HTMLInputElement).disabled).toBe(true);
    expect(q('sh-meta').textContent).toContain('planifiée J4');
    // même en retard => toujours verrouillée (non modifiable ni supprimable)
    gm.schedule = [{ questId: 'q1', day: 1, slot: 'matin', hours: 1, receivedDay: 1, choiceIndex: 0 }];
    ui.showSheet(pending(quest('q1', { hours: 1 })), 'Lucas');
    expect((q('btn-plan') as HTMLButtonElement).disabled).toBe(true);
    expect((q('sh-choices').querySelector('input[type="radio"]') as HTMLInputElement).disabled).toBe(true);
    expect(q('btn-refuse').classList.contains('hidden')).toBe(true);
    expect(q('sh-meta').textContent).toContain('en retard');
    // tâche d'entretien indépendante des locataires => pas de jauges voisin, méta parties communes
    gm.schedule = [];
    ui.showSheet(pending(quest('maint_hall', { residentId: '', maintenance: 'balayer', areaId: 'hall' }), false), 'Hall');
    expect(q('sh-meta').textContent).toContain('parties communes');
    expect(q('sh-trust').textContent).toContain('Entretien');
  });

  it('fiche mystère : meta « Enquête », aucun choix rendu, bouton enquête visible', () => {
    ui.showSheet(pending(quest('myst', { mystery: true, caseId: 'c1', choices: [{ label: 'X', money: 0, reputation: 0, result: 'r' }] })), 'Lucas');
    expect(q('sh-meta').textContent).toContain('Enquête');
    expect(q('sh-meta').textContent).not.toContain('PA');
    expect(q('sh-choices').children.length).toBe(0); // choix masqués sur un mystère
    expect(q('sh-plan-actions').classList.contains('hidden')).toBe(true);
    expect(q('btn-investigate').classList.contains('hidden')).toBe(false);
  });
});

describe('Chantier 01 — pastilles d\u2019impact par voisin dans la fiche', () => {
  it('dispute avec involves : pastilles nominatives (+/- confiance) sous chaque choix', () => {
    gm.residents = [
      { id: 'r1', name: 'Lucas', color: '#f00', apartment: 0 } as any,
      { id: 'r2', name: 'Mme Dubois', color: '#0f0', apartment: 1 } as any
    ];
    const data = quest('dispute', {
      residentId: 'r1',
      involves: 'r2',
      choices: [
        { label: 'Donner raison à Lucas', money: 0, reputation: 2, result: 'ok', hours: 0 },
        { label: 'Médiation approfondie', money: 0, reputation: 1, result: 'ok', hours: 2 }
      ]
    });
    ui.showSheet(pending(data), 'Lucas');
    const pills = root.querySelectorAll('.rel-pill');
    expect(pills.length).toBeGreaterThan(0);
    const text = Array.from(pills).map((p) => p.textContent).join(' | ');
    expect(text).toContain('Lucas +1');
    expect(text).toContain('Mme Dubois -1');
    expect(text).toContain('confiance');
  });

  it('choix avec cleanliness : pastille Propret\u00e9', () => {
    const data = quest('nettoyage', {
      residentId: 'r1',
      choices: [{ label: 'Nettoyer à fond', money: -2, reputation: 1, result: 'ok', cleanliness: 6, hours: 1 }]
    });
    ui.showSheet(pending(data), 'Lucas');
    const text = Array.from(root.querySelectorAll('.rel-pill')).map((p) => p.textContent).join(' | ');
    expect(text).toContain('Propreté +6');
  });
});

describe('Chantier 10 — fiche compacte mobile-first', () => {
  it('profil replié par défaut (sh-life/sh-lore cachés), dépliable au tap sur ⓘ Profil', () => {
    const data = quest('compact', {
      choices: [{ label: 'Choix A', money: 5, reputation: 2, result: 'ok A' }]
    });
    ui.showSheet(pending(data), 'Lucas');
    const toggle = root.querySelector('#btn-sh-profile') as HTMLElement;
    expect(toggle).not.toBeNull();
    expect(q('sh-life').classList.contains('hidden')).toBe(true); // replié par défaut
    expect(q('sh-lore').classList.contains('hidden')).toBe(true);
    toggle.click();
    expect(q('sh-life').classList.contains('hidden')).toBe(false);
    expect(q('sh-lore').classList.contains('hidden')).toBe(false);
  });

  it('bloc .who compact : 3 micro-chips (confiance, moral, amitié)', () => {
    ui.showSheet(pending(quest('chips')), 'Lucas');
    const chips = Array.from(root.querySelectorAll('.who-chip')).map((c) => c.textContent);
    expect(chips.length).toBe(3);
    expect(chips[0]).toContain('Conf.');
    expect(chips[1]).toContain('Moral');
    expect(chips[2]).toContain('Amitié');
  });
});
