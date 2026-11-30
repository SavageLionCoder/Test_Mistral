import { ArtLoader } from '../utils/ArtLoader';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { projectToScreen } from '../utils/ScreenProject';
import type { CameraLike } from '../utils/ScreenProject';
import { uiBridge } from './UiBridge';
import type { UiBridgeApi } from './UiBridge';
import { ROOT_HTML } from './templates';
import { SheetView } from './SheetView';
import { LodgeView } from './LodgeView';
import { InvestigationView } from './InvestigationView';
import { OverlaysView } from './OverlaysView';
import { AdminView } from './AdminView';
import type { AdminViewModel } from '../core/AdminStats';
import {
  BUBBLE_FALLBACK_SIZE,
  BUBBLE_MIN_Y,
  GAUGE_ICONS,
  bubbleBadgeText,
  bubbleBarWidth,
  clockText,
  computeBubblePos,
  DAY_TIMELINE_MARKS,
  dayProgressWidth,
  gaugeFillWidth,
  gaugeTrend,
  isGaugeCritical,
  isPortraitWidth,
  isUrgentBubble,
  phaseIcon,
  questLabel
} from './ux';
import type { BuildingTier, CaseData, CouncilView, QuestData } from '../core/types';
import type { PendingQuest } from '../systems/QuestSystem';
import type { DayPhase } from '../core/TimeSystem';
import type { AdminTab, AgendaView, ContractView, ImmeubleView, LodgeItem, LodgeTab, PlanningDayView, ScheduleEntryView, UICallbacks } from './viewModels';

export type { AdminTab, AgendaView, AptView, AreaView, ContractView, ImmeubleView, LodgeItem, LodgeTab, PlanningDayView, ScheduleEntryView, SkillView, UICallbacks } from './viewModels';

export class UI {
  static instance: UI;

  private cb!: UICallbacks;
  private el = {} as Record<string, HTMLElement>;
  private prev = { money: 50, reputation: 50, upkeep: 100 };
  public onSheetOpened: (() => void) | null = null;
  private sheet!: SheetView;
  private lodge!: LodgeView;
  private investigation!: InvestigationView;
  private overlays!: OverlaysView;
  private admin!: AdminView;

  constructor() {
    UI.instance = this;
  }

  build(root: HTMLElement): void {
    root.insertAdjacentHTML('beforeend', ROOT_HTML);

    for (const id of [
      'bubbles-layer', 'float-layer', 'flash', 'hud', 'g-money', 'g-rep', 'g-upkeep', 'clock', 'tier-badge', 'day-progress', 'day-progress-fill',
      'btn-pause', 'btn-speed', 'btn-lodge-investigate', 'inv-lodge-badge', 'lobby', 'empty-state', 'queue',
      'sheet-backdrop', 'sheet', 'btn-sheet-close', 'sh-portrait', 'sh-portrait-img', 'sh-name', 'sh-trust',
      'sh-morale-fill', 'sh-morale-val', 'sh-liked-fill', 'sh-liked-val', 'sh-life',
      'sh-lore', 'sh-title', 'sh-desc', 'sh-choices', 'btn-investigate',
      'investigation', 'btn-inv-close', 'inv-briefing', 'inv-count', 'inv-clues', 'inv-info', 'inv-note', 'inv-suspects',
      'gameover', 'over-logo', 'over-medal', 'over-text', 'over-best', 'btn-restart', 'btn-title',
      'pause-backdrop', 'pausemenu', 'btn-resume', 'btn-settings-pause', 'btn-quit',
      'settings', 'set-sfx', 'set-haptics', 'set-textsize', 'set-motion', 'set-update', 'btn-settings-close',
      'ap-pill', 'ap-val', 'btn-concierge', 'concierge-badge', 'lodge-backdrop', 'lodge', 'btn-lodge-close', 'lodge-tabs',
      'agenda', 'ag-day', 'ag-marks', 'ag-progress-fill', 'ag-routines', 'ag-items', 'ag-items-title', 'ag-empty', 'ag-contract', 'ag-planning', 'ag-pick-hint', 'ag-spec',
      'phone', 'ph-count', 'ph-items', 'ph-empty', 'ph-spec', 'ph-spec-tiers', 'ph-quests', 'ph-quests-title', 'ph-spec-pending', 'btn-loan',
      'council', 'cs-pill', 'cs-next', 'cs-hint', 'cs-proposals-title', 'cs-proposals',
      'cs-proposals-empty', 'cs-rules-title', 'cs-rules', 'cs-improvements-title', 'cs-improvements',
      'pane-immeuble', 'pane-clues', 'im-apts', 'im-areas', 'im-skills', 'im-day', 'im-life', 'im-maint', 'im-level', 'im-clean-fill', 'im-clean-label', 'im-next',
      'cl-list', 'cl-empty', 'cl-count', 'btn-reveal-clue',
      'sh-meta', 'btn-postpone',
      'btn-admin-pause',
      'admin-backdrop', 'admin', 'btn-admin-close', 'admin-tabs', 'adm-meta', 'adm-gauges', 'adm-quests', 'adm-council', 'adm-characters', 'adm-misc',
      'pane-immeuble', 'pane-clues', 'im-apts', 'im-areas', 'im-skills', 'im-day', 'im-maint', 'cl-list', 'cl-empty', 'cl-count', 'btn-reveal-clue',
      'sh-meta', 'btn-postpone', 'sh-plan-actions', 'btn-plan', 'btn-selfdone', 'btn-refuse',
      'btn-admin-pause',
      'admin-backdrop', 'admin', 'btn-admin-close', 'admin-tabs', 'adm-meta', 'adm-gauges', 'adm-quests', 'adm-council', 'adm-misc', 'adm-planning',
      'toast'
    ]) {
      this.el[id] = root.querySelector('#' + id) as HTMLElement;
    }
    this.el['over-logo'].setAttribute('src', ArtLoader.base() + 'sprites/logo.png');
    this.renderTimelineMarks(this.el['day-progress']);
    this.renderTimelineMarks(this.el['ag-marks']);
    this.bindRipples(root);
    this.sheet = new SheetView(this.el, { hideLodge: () => this.hideLodge(), onOpened: () => this.onSheetOpened?.() });
    this.lodge = new LodgeView(this.el);
    this.investigation = new InvestigationView(this.el);
    this.overlays = new OverlaysView(this.el);
    this.admin = new AdminView(this.el);
    const bridge: UiBridgeApi = {
      spawnCard: (q, who, onClick) => this.spawnCard(q, who, onClick),
      spawnBubble: (q, who, rid, onClick) => this.spawnBubble(q, who, rid, onClick),
      removeCard: (el) => this.removeCard(el),
      removeBubble: (el) => this.removeBubble(el),
      showSheet: (p, who) => this.showSheet(p as PendingQuest, who),
      hideSheet: () => this.hideSheet(),
      showInvestigation: (p, c, labels) => this.showInvestigation(p as PendingQuest, c, labels),
      hideInvestigation: () => this.hideInvestigation(),
      toast: (msg) => this.toast(msg),
      floatText: (text, cls) => this.floatText(text, cls),
      flash: (color) => this.flash(color)
    };
    Object.assign(uiBridge, bridge);
  }

  private renderTimelineMarks(container: HTMLElement): void {
    for (const m of DAY_TIMELINE_MARKS) {
      const mark = document.createElement('div');
      mark.className = 'tl-mark' + (m.progress === 0 ? ' tl-start' : '');
      mark.style.left = dayProgressWidth(m.progress) + '%';
      mark.dataset.hour = String(m.hour);
      const tick = document.createElement('span');
      tick.className = 'tl-tick';
      const label = document.createElement('span');
      label.className = 'tl-label';
      label.textContent = m.label;
      mark.append(tick, label);
      container.appendChild(mark);
    }
  }

  private bindRipples(root: HTMLElement): void {
    root.addEventListener('pointerdown', (e) => {
      const t = (e.target as HTMLElement).closest('button');
      if (!t) return;
      const r = document.createElement('span');
      r.className = 'ripple';
      const rect = t.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height);
      r.style.width = r.style.height = size + 'px';
      r.style.left = e.clientX - rect.left - size / 2 + 'px';
      r.style.top = e.clientY - rect.top - size / 2 + 'px';
      t.appendChild(r);
      window.setTimeout(() => r.remove(), 450);
    });
  }

  init(cb: UICallbacks): void {
    this.cb = cb;
    (this.el['btn-pause'] as HTMLButtonElement).onclick = () => {
      cb.onPauseMenuOpen();
      this.showPauseMenu();
    };
    (this.el['btn-speed'] as HTMLButtonElement).onclick = () => cb.onSpeed();
    (this.el['btn-concierge'] as HTMLButtonElement).onclick = () => cb.onConcierge(this.lodge.openTab ?? 'agenda');
    this.sheet.init(cb);
    this.lodge.init(cb);
    this.investigation.init(cb);
    this.overlays.init(cb);
    this.admin.init(cb);
  }

  refreshGauges(gm: GameManager): void {
    const upkeep = GameRules.buildingUpkeep(gm.commonAreas);
    this.setGauge('g-money', gm.money, this.prev.money);
    this.setGauge('g-rep', gm.reputation, this.prev.reputation);
    this.setGauge('g-upkeep', upkeep, this.prev.upkeep);
    this.prev = { money: gm.money, reputation: gm.reputation, upkeep };
    this.setTier(gm.getBuildingTier());
  }

  private setGauge(id: string, v: number, prevV: number): void {
    const g = this.el[id];
    (g.querySelector('.fill') as HTMLElement).style.width = gaugeFillWidth(v) + '%';
    const trend = g.querySelector('.trend') as HTMLElement;
    const t = gaugeTrend(v, prevV);
    trend.textContent = t.icon;
    trend.className = t.cls;
    (g.querySelector('.label') as HTMLElement).textContent = GAUGE_ICONS[id] + ' ' + v;
    g.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, Math.round(v)))));
    g.classList.toggle('critical', isGaugeCritical(v));
  }
  setClock(p: number, phase: DayPhase = 'night'): void {
    this.el['clock'].textContent = phaseIcon(phase) + clockText(p);
  }

  setDayProgress(p: number, phase: DayPhase): void {
    const fill = this.el['day-progress-fill'];
    fill.style.width = dayProgressWidth(p) + '%';
    fill.className = 'phase-' + phase;
  }

  setTier(tier: BuildingTier): void {
    const b = this.el['tier-badge'];
    const gm = GameManager.instance;
    b.textContent = 'Niv. ' + gm.buildingLevel + ' \u00b7 ' + GameRules.levelName(gm.buildingLevel);
    b.className = 'tier-' + tier;
  }

  refreshPause(gm: GameManager): void {
    this.el['btn-pause'].textContent = gm.paused ? '▶' : '⏸';
    this.el['btn-pause'].setAttribute('aria-label', gm.paused ? 'Reprendre' : 'Pause');
    this.el['btn-pause'].setAttribute('aria-pressed', String(gm.paused));
  }

  refreshSpeed(gm: GameManager): void {
    this.el['btn-speed'].textContent = '×' + gm.speed;
    this.el['btn-speed'].classList.toggle('active', gm.speed >= 2);
    this.el['btn-speed'].setAttribute('aria-pressed', String(gm.speed >= 2));
  }

  refreshMysteries(mysteryCount: number): void {
    const btn = this.el['btn-lodge-investigate'];
    const badge = this.el['inv-lodge-badge'];
    btn.classList.toggle('has-mystery', mysteryCount > 0);
    btn.classList.toggle('no-mystery', mysteryCount <= 0);
    badge.classList.toggle('hidden', mysteryCount <= 0);
    badge.textContent = String(mysteryCount);
  }

  setHudVisible(visible: boolean): void {
    this.el['hud'].classList.toggle('hidden', !visible);
    this.el['lobby'].classList.toggle('hidden', !visible);
  }

  setEmpty(empty: boolean): void {
    this.el['empty-state'].classList.toggle('hidden', !empty);
  }
  spawnCard(q: QuestData, who: string, onClick: () => void): HTMLElement {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card' + (q.mystery ? ' is-mystery' : '');
    const img = document.createElement('img');
    img.src = ArtLoader.base() + 'sprites/marker_' + (q.marker ?? q.id) + '.png';
    img.alt = '';
    const info = document.createElement('div');
    info.className = 'card-info';
    const t = document.createElement('div');
    t.className = 't';
    t.textContent = questLabel(q);
    const w = document.createElement('div');
    w.className = 'w';
    w.textContent = who + (q.mystery ? ' · 🔍' : '');
    info.append(t, w);
    card.append(img, info);
    card.onclick = onClick;
    this.el['queue'].appendChild(card);
    return card;
  }

  removeCard(el: HTMLElement): void {
    el.classList.add('out');
    window.setTimeout(() => el.remove(), 220);
  }

  /** Floating white pill callout bubble matching the mockup! */
  spawnBubble(q: QuestData, who: string, residentId: string, onClick: () => void): HTMLElement {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'quest-bubble' + (q.mystery ? ' mystery' : '');

    const avatar = document.createElement('div');
    avatar.className = 'qb-avatar';
    const img = document.createElement('img');
    // Alternate/show glossy quest icon or resident portrait cleanly
    img.src =
      ArtLoader.base() +
      'sprites/' +
      (q.mystery ? 'marker_' + (q.marker ?? q.id) : 'portrait_' + residentId) +
      '.png';
    img.alt = '';
    avatar.appendChild(img);

    const text = document.createElement('div');
    text.className = 'qb-text';
    const title = document.createElement('div');
    title.className = 'qb-title';
    title.textContent = questLabel(q);
    const sub = document.createElement('div');
    sub.className = 'qb-sub';
    sub.textContent = who;
    const bar = document.createElement('div');
    bar.className = 'qb-bar';
    const fill = document.createElement('div');
    fill.className = 'qb-bar-fill';
    bar.appendChild(fill);
    text.append(title, sub, bar);

    const badge = document.createElement('span');
    badge.className = 'qb-badge';
    badge.textContent = q.mystery ? '?' : '!';

    b.append(avatar, text, badge);
    b.onclick = onClick;
    this.el['bubbles-layer'].appendChild(b);
    return b;
  }

  removeBubble(el: HTMLElement): void {
    el.classList.add('out');
    window.setTimeout(() => el.remove(), 200);
  }
  updateBubbles(queue: PendingQuest[], camera: CameraLike, dom: HTMLElement): void {
    const w = dom.clientWidth || window.innerWidth;
    const h = dom.clientHeight || window.innerHeight;
    const isPortrait = isPortraitWidth(w);
    const hudH = this.el['hud'].offsetHeight;
    const minY = hudH > 0 ? hudH : BUBBLE_MIN_Y;
    const usedYLeft: number[] = [];
    const usedYRight: number[] = [];

    for (const p of queue) {
      const el = p.bubbleEl;
      const apt = p.apartment;
      if (!el || !apt) continue;

      const world = apt.getBubbleAnchorWorld();
      const sp = projectToScreen(camera, world, dom);
      const sx = sp.x;
      const sy = sp.y;

      const isLeft = apt.column === 0;
      const bw = el.offsetWidth || (isPortrait ? BUBBLE_FALLBACK_SIZE.portraitW : BUBBLE_FALLBACK_SIZE.landscapeW);
      const bh = el.offsetHeight || BUBBLE_FALLBACK_SIZE.h;

      const list = isLeft ? usedYLeft : usedYRight;
      const pos = computeBubblePos({ w, h, sx, sy, isLeft, bw, bh, usedY: list, minY });
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;

      const crit = apt.criticality;
      el.classList.toggle('urgent', isUrgentBubble(crit));
      if (p.cardEl) p.cardEl.classList.toggle('urgent', isUrgentBubble(crit));
      const fill = el.querySelector('.qb-bar-fill') as HTMLElement | null;
      if (fill) fill.style.width = bubbleBarWidth(crit) + '%';
      const badge = el.querySelector('.qb-badge') as HTMLElement | null;
      if (badge) badge.textContent = bubbleBadgeText(crit, p.data.mystery);
    }
  }

  // ----- délégation vues -----

  showSheet(p: PendingQuest, who: string): void {
    this.sheet.showSheet(p, who);
  }

  hideSheet(): void {
    this.sheet.hideSheet();
  }

  showLodge(tab: LodgeTab): void {
    this.lodge.showLodge(tab);
  }

  switchTab(tab: LodgeTab): void {
    this.lodge.switchTab(tab);
  }

  showAgenda(vm: AgendaView, items: LodgeItem[]): void {
    this.lodge.showAgenda(vm, items);
  }

  showPhone(items: LodgeItem[]): void {
    this.lodge.showPhone(items);
  }

  showCouncil(vm: CouncilView): void {
    this.lodge.showCouncil(vm);
  }

  showImmeuble(vm: ImmeubleView): void {
    this.lodge.showImmeuble(vm);
  }

  setContract(vm: ContractView): void {
    this.lodge.setContract(vm);
  }

  setClues(clues: string[], canReveal: boolean): void {
    this.lodge.setClues(clues, canReveal);
  }

  setPlanning(planning: PlanningDayView[]): void {
    this.lodge.setPlanning(planning);
  }

  beginSchedulePick(p: PendingQuest): void {
    this.lodge.beginSchedulePick(p);
  }

  clearSchedulePick(): void {
    this.lodge.clearSchedulePick();
  }

  hideLodge(): void {
    this.lodge.hideLodge();
  }

  isLodgeOpen(): boolean {
    return this.lodge.isLodgeOpen();
  }

  get openTab(): LodgeTab | null {
    return this.lodge.openTab;
  }

  refreshLodgeItems(items: LodgeItem[]): void {
    this.lodge.refreshLodgeItems(items);
  }

  refreshAgendaProgress(progress: number, phase: DayPhase, day: number): void {
    this.lodge.refreshAgendaProgress(progress, phase, day);
  }

  refreshConciergeBadge(attn: boolean): void {
    this.lodge.refreshConciergeBadge(attn);
  }

  refreshCouncil(vm: CouncilView): void {
    this.lodge.refreshCouncil(vm);
  }

  refreshAp(gm: GameManager): void {
    this.lodge.refreshAp(gm);
  }

  showInvestigation(p: PendingQuest, c: CaseData | null, suspectLabels?: string[]): void {
    this.investigation.showInvestigation(p, c, suspectLabels);
  }

  hideInvestigation(): void {
    this.investigation.hideInvestigation();
  }

  showClue(text: string): void {
    this.investigation.showClue(text);
  }

  markClueRead(i: number): void {
    this.investigation.markClueRead(i);
  }

  setSuspectsEnabled(on: boolean): void {
    this.investigation.setSuspectsEnabled(on);
  }

  toast(msg: string): void {
    this.overlays.toast(msg);
  }

  floatText(text: string, cls: 'pos' | 'neg'): void {
    this.overlays.floatText(text, cls);
  }

  flash(color: string): void {
    this.overlays.flash(color);
  }

  showGameOver(gm: GameManager): void {
    this.overlays.showGameOver(gm);
  }

  showPauseMenu(): void {
    this.overlays.showPauseMenu();
  }

  hidePauseMenu(): void {
    this.overlays.hidePauseMenu();
  }

  showSettings(fromPause: boolean): void {
    this.overlays.showSettings(fromPause);
  }

  hideSettings(): void {
    this.overlays.hideSettings();
  }

  isSheetOpen(): boolean {
    return !this.el['sheet'].classList.contains('hidden');
  }

  isInvestigationOpen(): boolean {
    return !this.el['investigation'].classList.contains('hidden');
  }

  isPauseMenuOpen(): boolean {
    return !this.el['pausemenu'].classList.contains('hidden');
  }

  isSettingsOpen(): boolean {
    return !this.el['settings'].classList.contains('hidden');
  }

  // ----- panneau admin -----

  showAdmin(vm: AdminViewModel): void {
    this.admin.show(vm);
  }

  hideAdmin(): void {
    this.admin.hide();
  }

  isAdminOpen(): boolean {
    return this.admin.isOpen();
  }

  switchAdminTab(tab: AdminTab): void {
    this.admin.switchTab(tab);
  }
}
