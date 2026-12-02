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
import { PlanningView } from './PlanningView';
import { InvestigationView } from './InvestigationView';
import { OverlaysView } from './OverlaysView';
import { AdminView } from './AdminView';
import { decoIcon } from './icons';
import type { AdminViewModel } from '../core/AdminStats';
import type { PlanningSlotId } from '../core/types';
import {
  BUBBLE_FALLBACK_SIZE,
  BUBBLE_MIN_Y,
  GAUGE_ICONS,
  PHASE_META,
  bubbleBadgeText,
  bubbleBarWidth,
  clockText,
  computeBubblePos,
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
  planner!: PlanningView;
  private plannerItems: LodgeItem[] = [];
  private lastPlanner: { days: PlanningDayView[]; overdue: ScheduleEntryView[]; progress: number } | null = null;
  private investigation!: InvestigationView;
  private overlays!: OverlaysView;
  private admin!: AdminView;

  constructor() {
    UI.instance = this;
  }

  build(root: HTMLElement): void {
    this.lastClockKey = '';
    this.lastGaugeVal = {};
    root.insertAdjacentHTML('beforeend', ROOT_HTML);

    for (const id of [
      'bubbles-layer', 'float-layer', 'flash', 'hud', 'g-money', 'g-rep', 'g-upkeep', 'clock', 'tier-badge', 'event-badge', 'btn-skip-night',
      'btn-pause', 'btn-speed', 'btn-lodge-investigate', 'inv-lodge-text', 'inv-lodge-badge', 'lobby', 'empty-state', 'queue',
      'sheet-backdrop', 'sheet', 'btn-sheet-close', 'sh-portrait', 'sh-portrait-img', 'sh-name', 'sh-trust',
      'sh-morale-fill', 'sh-morale-val', 'sh-liked-fill', 'sh-liked-val', 'sh-life',
      'sh-lore', 'sh-title', 'sh-desc', 'sh-choices', 'btn-investigate', 'btn-calm',
      'investigation', 'btn-inv-close', 'inv-briefing', 'inv-count', 'inv-clues', 'inv-info', 'inv-note', 'inv-suspects',
      'gameover', 'over-logo', 'over-medal', 'over-text', 'over-best', 'btn-restart', 'btn-title', 'over-title', 'over-score', 'over-recap', 'btn-endless', 'btn-end-season',
      'pause-backdrop', 'pausemenu', 'btn-resume', 'btn-settings-pause', 'btn-quit',
      'settings', 'set-sfx', 'set-haptics', 'set-textsize', 'set-motion', 'set-update', 'btn-settings-log', 'btn-settings-close',
      'btn-concierge', 'concierge-badge', 'lodge-backdrop', 'lodge', 'btn-lodge-close', 'lodge-tabs',
      'agenda', 'ag-day', 'ag-contract', 'ag-planning', 'ag-pick-hint', 'ag-spec',
      'phone', 'ph-count', 'ph-items', 'ph-empty', 'ph-spec', 'ph-spec-tiers', 'ph-quests', 'ph-quests-title', 'ph-spec-pending', 'btn-loan',
      'council', 'cs-pill', 'cs-next', 'cs-hint', 'cs-proposals-title', 'cs-proposals',
      'cs-proposals-empty', 'cs-rules-title', 'cs-rules', 'cs-improvements-title', 'cs-improvements',
      'pane-immeuble', 'pane-clues', 'im-apts', 'im-skills', 'im-day', 'im-life', 'im-maint', 'im-level', 'im-clean-fill', 'im-clean-label', 'im-next',
      'cl-list', 'cl-empty', 'cl-count', 'btn-reveal-clue',
      'sh-meta', 'sh-plan-actions', 'btn-plan', 'btn-refuse',
      'btn-admin-pause',
      'admin-backdrop', 'admin', 'btn-admin-close', 'admin-tabs', 'adm-meta', 'adm-log-status', 'btn-admin-log',
      'adm-gauges', 'adm-quests', 'adm-council', 'adm-characters', 'adm-misc', 'adm-planning',
      'planner-backdrop', 'planner', 'pl-day', 'btn-planner-close', 'pl-pick-hint', 'pl-planning', 'ag-proactive', 'im-candidates', 'im-lodge-upgrades',
      'toast'
    ]) {
      this.el[id] = root.querySelector('#' + id) as HTMLElement;
    }
    this.el['over-logo'].setAttribute('src', ArtLoader.base() + 'sprites/logo.png');
    this.bindRipples(root);
    this.sheet = new SheetView(this.el, { hideLodge: () => this.hideLodge(), onOpened: () => this.onSheetOpened?.() });
    this.lodge = new LodgeView(this.el);
    this.planner = new PlanningView(
      { 'ag-planning': this.el['pl-planning'], 'ag-pick-hint': this.el['pl-pick-hint'] },
      () => this.cb,
      () => this.plannerItems
    );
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
    (this.el['btn-skip-night'] as HTMLButtonElement).onclick = () => cb.onSkipNight?.();
    (this.el['btn-concierge'] as HTMLButtonElement).onclick = () => cb.onConcierge(this.lodge.openTab ?? 'agenda');
    (this.el['btn-planner-close'] as HTMLButtonElement).onclick = () => cb.onPlannerClose();
    this.el['planner-backdrop'].onclick = () => cb.onPlannerClose();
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

  private lastClockKey = '';
  private lastGaugeVal: Record<string, string> = {};

  private setGauge(id: string, v: number, prevV: number): void {
    const g = this.el[id];
    (g.querySelector('.fill') as HTMLElement).style.width = gaugeFillWidth(v) + '%';
    const trend = g.querySelector('.trend') as HTMLElement;
    const t = gaugeTrend(v, prevV);
    if (trend.textContent !== t.icon) trend.textContent = t.icon;
    if (trend.className !== t.cls) trend.className = t.cls;
    const valKey = String(v);
    if (this.lastGaugeVal[id] !== valKey) {
      this.lastGaugeVal[id] = valKey;
      (g.querySelector('.label') as HTMLElement).innerHTML = GAUGE_ICONS[id] + ' ' + v;
    }
    g.setAttribute('aria-valuenow', String(Math.max(0, Math.min(100, Math.round(v)))));
    g.classList.toggle('critical', isGaugeCritical(v));
  }
  setClock(p: number, phase: DayPhase = 'night', day?: number): void {
    const d = day ?? GameManager.instance.day;
    const txt = 'J' + d + ' · ' + clockText(p);
    const key = phase + '|' + txt;
    if (key === this.lastClockKey) return;
    this.lastClockKey = key;
    this.el['clock'].innerHTML = phaseIcon(phase) + txt;
  }

  /** Chantier 04 — pastille événement annoncé à côté du jour (ex. « J5 · ⚑ J7 »). */
  refreshEventBadge(text: string | null): void {
    const b = this.el['event-badge'];
    if (!b) return;
    b.classList.toggle('hidden', !text);
    if (text) b.textContent = text;
  }

  refreshSkipNight(show: boolean, blockedTitle?: string): void {
    const btn = this.el['btn-skip-night'];
    btn?.classList.toggle('hidden', !show);
    if (btn) btn.title = blockedTitle ?? 'Avancer directement au matin (06h50)';
  }

  setTier(tier: BuildingTier): void {
    const b = this.el['tier-badge'];
    const gm = GameManager.instance;
    b.textContent = 'Niv. ' + gm.buildingLevel + ' · ' + GameRules.levelName(gm.buildingLevel);
    b.className = 'tier-' + tier;
  }

  refreshPause(gm: GameManager): void {
    this.el['btn-pause'].innerHTML = gm.paused ? decoIcon('play', 'ico-btn') : decoIcon('pause', 'ico-btn');
    this.el['btn-pause'].setAttribute('aria-label', gm.paused ? 'Reprendre' : 'Pause');
    this.el['btn-pause'].setAttribute('aria-pressed', String(gm.paused));
  }

  refreshSpeed(gm: GameManager): void {
    this.el['btn-speed'].textContent = '×' + gm.speed;
    this.el['btn-speed'].classList.toggle('active', gm.speed >= 2);
    this.el['btn-speed'].setAttribute('aria-pressed', String(gm.speed >= 2));
  }

  refreshMysteries(mysteryCount: number): void {
    const btn = this.el['btn-lodge-investigate'] as HTMLButtonElement;
    const badge = this.el['inv-lodge-badge'];
    const txt = this.el['inv-lodge-text'];
    btn.classList.toggle('has-mystery', mysteryCount > 0);
    btn.classList.toggle('no-mystery', mysteryCount <= 0);
    btn.disabled = mysteryCount <= 0;
    if (txt) {
      txt.textContent = mysteryCount > 0 ? 'ENQUÊTER' : 'Aucun mystère en attente';
    }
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

  /** Place les doléances non planifiées en tête de liste devant les tâches déjà planifiées. */
  sortQueue(queue: PendingQuest[], isScheduled: (questId: string) => boolean): void {
    const host = this.el['queue'];
    if (!host) return;
    const sorted = [...queue].sort((a, b) => Number(isScheduled(a.data.id)) - Number(isScheduled(b.data.id)));
    for (const p of sorted) {
      if (p.cardEl && p.cardEl.parentElement === host) host.appendChild(p.cardEl);
    }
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
    w.textContent = who;
    if (q.mystery) {
      w.insertAdjacentHTML('beforeend', ' · ' + decoIcon('clues', 'ico-xs'));
    }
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
    const isCommon = residentId === '__common__' || q.maintenance !== undefined || (!!q.areaId && !q.residentId);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'quest-bubble' + (q.mystery ? ' mystery' : '') + (isCommon ? ' common-area' : '');

    const avatar = document.createElement('div');
    avatar.className = 'qb-avatar';
    const img = document.createElement('img');
    img.src =
      ArtLoader.base() +
      'sprites/' +
      (q.mystery || isCommon ? 'marker_' + (q.marker ?? q.id) : 'portrait_' + residentId) +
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
  updateBubbles(
    queue: PendingQuest[],
    camera: CameraLike,
    dom: HTMLElement,
    getCommonAnchor?: (areaId?: string) => Parameters<typeof projectToScreen>[1],
    slotInfo?: { slot: PlanningSlotId | null; hour: number }
  ): void {
    const w = dom.clientWidth || window.innerWidth;
    const h = dom.clientHeight || window.innerHeight;
    const isPortrait = isPortraitWidth(w);
    const hudH = this.el['hud'].offsetHeight;
    const minY = hudH > 0 ? hudH : BUBBLE_MIN_Y;
    const usedYLeft: number[] = [];
    const usedYRight: number[] = [];
    const usedYCenter: number[] = [];
    const slotInitial: Record<string, string> = { matin: 'M', aprem: 'A', soir: 'S' };

    for (const p of queue) {
      const el = p.bubbleEl;
      const apt = p.apartment;
      if (!el) continue;
      const world = apt ? apt.getBubbleAnchorWorld() : getCommonAnchor?.(p.commonAreaId ?? p.data.areaId);
      if (!world) continue;

      const gm = GameManager.instance;
      const schedEntry = gm.schedule.find((e) => e.questId === p.data.id);
      const scheduled = !!schedEntry;
      const overdue = !!schedEntry && schedEntry.day < gm.day;
      const crit = apt ? apt.criticality : (p.criticality ?? 0);

      el.classList.toggle('planned', scheduled && !overdue);
      el.classList.toggle('overdue', overdue);
      el.classList.toggle('urgent', !scheduled && isUrgentBubble(crit));
      // Chantier 06 — tâche en cours d'exécution sur le créneau courant : progression visible.
      let prog: number | null = null;
      if (scheduled && schedEntry && slotInfo && schedEntry.day === gm.day && slotInfo.slot === schedEntry.slot) {
        const def = GameRules.slotDef(schedEntry.slot);
        const endHour = schedEntry.resolveAtHour ?? def.startHour + def.hours;
        const span = Math.max(0.25, endHour - def.startHour);
        prog = Math.max(0, Math.min(1, (slotInfo.hour - def.startHour) / span));
      }
      el.classList.toggle('in-progress', prog !== null);
      let progBar = el.querySelector('.qb-prog') as HTMLElement | null;
      if (prog !== null) {
        if (!progBar) {
          progBar = document.createElement('div');
          progBar.className = 'qb-prog';
          el.appendChild(progBar);
        }
        progBar.style.width = Math.round(prog * 100) + '%';
      } else if (progBar) {
        progBar.remove();
      }
      if (scheduled && schedEntry) {
        el.title = questLabel(p.data) + ' — J' + schedEntry.day + ' ' + GameRules.slotDef(schedEntry.slot).label + ' (verrouillée)';
      } else {
        el.title = '';
      }

      const sp = projectToScreen(camera, world, dom);
      const sx = sp.x;
      const sy = sp.y;
      const bw = el.offsetWidth || (scheduled ? 52 : isPortrait ? BUBBLE_FALLBACK_SIZE.portraitW : BUBBLE_FALLBACK_SIZE.landscapeW);
      const bh = el.offsetHeight || (scheduled ? 36 : BUBBLE_FALLBACK_SIZE.h);

      if (!apt) {
        let tx = Math.max(8, Math.min(w - bw - 8, sx - bw * 0.5));
        let ty = Math.max(minY, Math.min(h - 140 - bh, sy - bh * 0.5));
        for (const prevY of usedYCenter) {
          if (Math.abs(ty - prevY) < bh + 8) ty = prevY + bh + 8;
        }
        usedYCenter.push(ty);
        el.style.transform = `translate3d(${Math.round(tx)}px, ${Math.round(ty)}px, 0)`;
      } else {
        const isLeft = apt.column === 0;
        const list = isLeft ? usedYLeft : usedYRight;
        const pos = computeBubblePos({ w, h, sx, sy, isLeft, bw, bh, usedY: list, minY });
        el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
      }

      if (p.cardEl) {
        p.cardEl.classList.toggle('planned', scheduled && !overdue);
        p.cardEl.classList.toggle('overdue', overdue);
        p.cardEl.classList.toggle('urgent', !scheduled && isUrgentBubble(crit));
        let cb = p.cardEl.querySelector('.card-planned') as HTMLElement | null;
        if (scheduled && !cb) {
          cb = document.createElement('span');
          cb.className = 'card-planned';
          p.cardEl.appendChild(cb);
        } else if (!scheduled && cb) {
          cb.remove();
          cb = null;
        }
        if (cb) {
          cb.innerHTML = overdue ? decoIcon('clock', 'ico-xs') : decoIcon('agenda', 'ico-xs');
          cb.title = overdue ? 'En retard (verrouillée)' : 'Planifiée dans l’agenda (verrouillée)';
        }
      }
      const fill = el.querySelector('.qb-bar-fill') as HTMLElement | null;
      if (fill) fill.style.width = bubbleBarWidth(crit) + '%';
      const badge = el.querySelector('.qb-badge') as HTMLElement | null;
      if (badge) {
        if (overdue && schedEntry) badge.innerHTML = decoIcon('clock', 'ico-xs') + ' J' + schedEntry.day;
        else if (scheduled && schedEntry) badge.innerHTML = decoIcon('agenda', 'ico-xs') + ' J' + schedEntry.day + (slotInitial[schedEntry.slot] ?? '');
        else badge.textContent = bubbleBadgeText(crit, p.data.mystery);
      }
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

  setAgendaData(vm: AgendaView, items: LodgeItem[]): void {
    this.lodge.setAgendaData(vm, items);
  }

  setCouncil(vm: CouncilView): void {
    this.lodge.setCouncil(vm);
  }

  setImmeuble(vm: ImmeubleView): void {
    this.lodge.setImmeuble(vm);
  }

  beginSchedulePick(p: PendingQuest): void {
    this.lodge.beginSchedulePick(p);
  }

  clearSchedulePick(): void {
    this.lodge.clearSchedulePick();
  }

  // ----- Écran dédié « Planifier » (calendrier plein écran, hors loge) -----

  setPlannerItems(items: LodgeItem[]): void {
    this.plannerItems = items;
  }

  isPlannerOpen(): boolean {
    return !this.el['planner'].classList.contains('hidden');
  }

  showPlanner(days: PlanningDayView[], overdue: ScheduleEntryView[], progress: number, phase: DayPhase, day: number): void {
    this.lastPlanner = { days, overdue, progress };
    this.el['pl-day'].innerHTML = PHASE_META[phase].icon + ' J' + day;
    this.el['planner-backdrop'].classList.remove('hidden');
    this.el['planner'].classList.remove('hidden');
    this.planner.render(days, overdue, progress);
  }

  hidePlanner(): void {
    this.planner.clearPick();
    this.el['planner'].classList.add('hidden');
    this.el['planner-backdrop'].classList.add('hidden');
  }

  setPlannerPlanning(days: PlanningDayView[], progress: number): void {
    if (!this.lastPlanner) return;
    this.lastPlanner = { ...this.lastPlanner, days, progress };
    if (this.isPlannerOpen()) this.planner.render(this.lastPlanner.days, this.lastPlanner.overdue, this.lastPlanner.progress);
  }

  beginPlannerPick(p: PendingQuest): void {
    this.planner.beginPick(p);
    if (this.lastPlanner && this.isPlannerOpen()) this.planner.render(this.lastPlanner.days, this.lastPlanner.overdue, this.lastPlanner.progress);
  }

  clearPlannerPick(): void {
    this.planner.clearPick();
    if (this.lastPlanner && this.isPlannerOpen()) this.planner.render(this.lastPlanner.days, this.lastPlanner.overdue, this.lastPlanner.progress);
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

  refreshConciergeBadge(attn: boolean | number): void {
    this.lodge.refreshConciergeBadge(attn);
  }

  refreshCouncil(vm: CouncilView): void {
    this.lodge.refreshCouncil(vm);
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

  /** Chantier 06 — flash doré festif (adoption de travaux au conseil). */
  flashGold(): void {
    this.overlays.flash('rgba(255, 216, 138, 0.42)');
  }

  flash(color: string): void {
    this.overlays.flash(color);
  }

  showGameOver(gm: GameManager): void {
    this.overlays.showGameOver(gm);
  }

  /** Chantier 09 — écran de Victoire de Saison (Niveau 5). */
  showVictory(gm: GameManager): void {
    this.overlays.showVictory(gm);
  }

  hideVictory(): void {
    this.overlays.hideVictory();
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

  refreshBalanceLog(recording: boolean, count: number): void {
    const sBtn = this.el['btn-settings-log'] as HTMLButtonElement | undefined;
    const aBtn = this.el['btn-admin-log'] as HTMLButtonElement | undefined;
    const st = this.el['adm-log-status'];
    if (sBtn) {
      sBtn.textContent = recording ? 'Arrêter & Sauver (' + count + ')' : 'Démarrer';
      sBtn.classList.toggle('recording', recording);
    }
    if (aBtn) {
      aBtn.textContent = recording ? 'Arrêter & Exporter (' + count + ')' : 'Enregistrer';
      aBtn.classList.toggle('recording', recording);
    }
    if (st) {
      st.textContent = recording ? 'Enregistrement actif · ' + count + ' action(s)' : 'Logs équilibrage : inactif';
    }
  }
}
