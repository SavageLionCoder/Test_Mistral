import { ArtLoader } from '../utils/ArtLoader';
import { GameManager } from '../core/GameManager';
import { deadlineLabel } from '../core/DeadlineRules';
import { PROACTIVE_ACTIONS } from '../core/ProactiveActions';
import { renderCandidateOffers, renderLodgeUpgrades } from './ImmeubleExtrasView';
import { GameRules } from '../core/GameRules';
import { CONFIG, SPECIALIST_KIND_META, SPECIALIST_TIER_META } from '../core/GameConfig';
import { COUNCIL_KIND_META, GAUGE_ICONS, PHASE_META, PHASE_ORDER, WORK_ELEMENT_META } from './ux';
import { decoIcon, specialistKindIcon, specialistTierIcon } from './icons';
import { deltaSpan, tagSpan } from './domHelpers';
import type { ApartmentStatus, CouncilProposalData, CouncilView, SpecialistKind, SpecialistSave, SpecialistTier } from '../core/types';
import type { DayPhase } from '../core/TimeSystem';
import { PlanningView } from './PlanningView';
import type { AgendaView, ContractView, ImmeubleView, LodgeItem, LodgeTab, PlanningDayView, ScheduleEntryView, UICallbacks } from './viewModels';
import type { PendingQuest } from '../systems/QuestSystem';

export class LodgeView {
  private cb!: UICallbacks;
  private lodgeTab: LodgeTab | null = null;
  private lastAgenda: { vm: AgendaView; items: LodgeItem[] } | null = null;
  private lastItems: LodgeItem[] | null = null;
  private lastCouncil: CouncilView | null = null;
  private lastImmeuble: ImmeubleView | null = null;
  private lastContract: ContractView | null = null;
  private lastClues: string[] | null = null;
  private canReveal = false;
  private specTier: SpecialistTier = 'standard';

  private planning: PlanningView;

  constructor(private el: Record<string, HTMLElement>) {
    this.planning = new PlanningView(el, () => this.cb, () => this.lastItems ?? []);
  }

  init(cb: UICallbacks): void {
    this.cb = cb;
    (this.el['btn-lodge-close'] as HTMLButtonElement).onclick = () => cb.onLodgeClose();
    this.el['lodge-backdrop'].onclick = () => cb.onLodgeClose();
    for (const b of Array.from(this.el['lodge-tabs'].querySelectorAll('.ltab'))) {
      (b as HTMLButtonElement).onclick = () => this.switchTab((b as HTMLElement).dataset.tab as LodgeTab);
    }
    (this.el['btn-loan'] as HTMLButtonElement).onclick = () => cb.onTakeLoan();
    (this.el['btn-reveal-clue'] as HTMLButtonElement).onclick = () => cb.onRevealClue();
    (this.el['btn-lodge-investigate'] as HTMLButtonElement).onclick = () => cb.onMagnifier();
    for (const b of Array.from(this.el['lodge'].querySelectorAll('.ph-spec-btn[data-kind]'))) {
      (b as HTMLButtonElement).onclick = () =>
        cb.onCallSpecialist((b as HTMLElement).dataset.kind as SpecialistKind, this.specTier);
    }
  }

  showLodge(tab: LodgeTab): void {
    this.el['lodge-backdrop'].classList.remove('hidden');
    this.el['lodge'].classList.remove('hidden');
    this.switchTab(tab);
  }

  switchTab(tab: LodgeTab): void {
    this.lodgeTab = tab;
    for (const pane of ['agenda', 'phone', 'council', 'pane-immeuble', 'pane-clues']) {
      this.el[pane].classList.add('hidden');
    }
    for (const b of Array.from(this.el['lodge-tabs'].querySelectorAll('.ltab'))) {
      const on = (b as HTMLElement).dataset.tab === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
    if (tab === 'agenda') {
      this.el['agenda'].classList.remove('hidden');
      if (this.lastAgenda) this.renderAgenda(this.lastAgenda.vm, this.lastAgenda.items);
      if (this.lastContract) this.renderContract(this.lastContract);
    } else if (tab === 'phone') {
      this.el['phone'].classList.remove('hidden');
      if (this.lastItems) this.renderPhoneItems(this.lastItems);
      this.renderSpecCall();
      this.renderSpecialistsPending();
    } else if (tab === 'council') {
      this.el['council'].classList.remove('hidden');
      if (this.lastCouncil) this.renderCouncil(this.lastCouncil);
    } else if (tab === 'immeuble') {
      this.el['pane-immeuble'].classList.remove('hidden');
      if (this.lastImmeuble) this.renderImmeuble(this.lastImmeuble);
    } else if (tab === 'clues') {
      this.el['pane-clues'].classList.remove('hidden');
      this.renderClues();
    }
  }

  showAgenda(vm: AgendaView, items: LodgeItem[]): void { this.lastAgenda = { vm, items }; this.lastItems = items; this.showLodge('agenda'); }
  showPhone(items: LodgeItem[]): void { this.lastItems = items; this.showLodge('phone'); }
  showCouncil(vm: CouncilView): void { this.lastCouncil = vm; this.showLodge('council'); }
  showImmeuble(vm: ImmeubleView): void { this.lastImmeuble = vm; this.showLodge('immeuble'); }
  setContract(vm: ContractView): void { this.lastContract = vm; if (this.lodgeTab === 'agenda') this.renderContract(vm); }
  setClues(clues: string[], canReveal: boolean): void { this.lastClues = clues; this.canReveal = canReveal; if (this.lodgeTab === 'clues') this.renderClues(); }
  setAgendaData(vm: AgendaView, items: LodgeItem[]): void {
    this.lastAgenda = { vm, items };
    this.lastItems = items;
    if (this.lodgeTab === 'agenda') this.renderAgenda(vm, items);
  }
  setCouncil(vm: CouncilView): void { this.lastCouncil = vm; if (this.lodgeTab === 'council') this.renderCouncil(vm); }
  setImmeuble(vm: ImmeubleView): void { this.lastImmeuble = vm; if (this.lodgeTab === 'immeuble') this.renderImmeuble(vm); }
  setPlanning(planning: PlanningDayView[]): void {
    if (this.lastAgenda) this.lastAgenda.vm = { ...this.lastAgenda.vm, planning };
    if (this.lodgeTab === 'agenda' && this.lastAgenda) this.renderPlanning(this.lastAgenda.vm.planning, this.lastAgenda.vm.overdue, this.lastAgenda.vm.progress);
  }
  /** Mode « choisir un créneau » après le bouton « Planifier » de la fiche. */
  beginSchedulePick(p: PendingQuest): void { this.planning.beginPick(p); if (this.lodgeTab === 'agenda' && this.lastAgenda) this.renderAgenda(this.lastAgenda.vm, this.lastAgenda.items); }
  clearSchedulePick(): void { this.planning.clearPick(); if (this.lodgeTab === 'agenda' && this.lastAgenda) this.renderAgenda(this.lastAgenda.vm, this.lastAgenda.items); }
  hideLodge(): void {
    this.lodgeTab = null;
    this.lastProgressKey = '';
    this.planning.clearPick();
    this.el['lodge'].classList.add('hidden');
    this.el['lodge-backdrop'].classList.add('hidden');
  }
  isLodgeOpen(): boolean { return this.lodgeTab !== null; }
  get openTab(): LodgeTab | null { return this.lodgeTab; }
  refreshLodgeItems(items: LodgeItem[]): void {
    this.lastItems = items;
    if (this.lodgeTab === 'phone') this.renderPhoneItems(items);
  }

  /** Chantier 05 — encart actions proactives (onglet Agenda) : max 1 planifiée à la fois. */
  private renderProactiveActions(): void {
    const gm = GameManager.instance;
    const box = this.el['ag-proactive'];
    if (!box) return;
    box.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'ag-proactive-title';
    title.textContent = 'Actions proactives (initier, planifier, anticiper)';
    box.appendChild(title);
    const already = gm.schedule.some((e) => PROACTIVE_ACTIONS.some((a) => a.id === e.questId));
    for (const def of PROACTIVE_ACTIONS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const affordable = gm.money >= -def.cost;
      btn.className = 'ag-proactive-btn' + ((already || !affordable) ? ' disabled' : '');
      btn.disabled = already || !affordable;
      btn.innerHTML =
        '<b>' + def.label + '</b> · ' + (def.cost ? def.cost + ' F' : 'gratuit') + ' · ' + def.hours + 'h' +
        '<span class="ag-proactive-desc">' + def.description + '</span>';
      btn.title = already ? 'Une action proactive est déjà planifiée.' : def.description;
      btn.onclick = () => { if (!btn.disabled) this.cb.onProactiveAction?.(def.id); };
      box.appendChild(btn);
    }
  }

  private lastProgressKey = '';

  refreshAgendaProgress(progress: number, phase: DayPhase, day: number): void {
    if (this.lastAgenda) this.lastAgenda.vm = { ...this.lastAgenda.vm, progress, phase, day };
    if (this.lodgeTab !== 'agenda') return;
    const key = day + '|' + phase;
    if (key === this.lastProgressKey) return;
    this.lastProgressKey = key;
    const meta = PHASE_META[phase];
    this.el['ag-day'].innerHTML = meta.icon + ' J' + day + ' · ' + meta.label;
  }

  /** Chantier 10 — micro-badges des onglets (compteurs réels). */
  refreshTabBadges(state: { agenda: boolean; phone: number; council: boolean; immeuble: number; clues: number }): void {
    const tabs = this.el['lodge-tabs'];
    if (!tabs) return;
    const values: Record<string, string | null> = {
      agenda: state.agenda ? '\u2022' : null,
      phone: state.phone > 0 ? String(state.phone) : null,
      council: state.council ? '!' : null,
      immeuble: state.immeuble > 0 ? String(state.immeuble) : null,
      clues: state.clues > 0 ? String(state.clues) : null
    };
    for (const b of Array.from(tabs.querySelectorAll('.ltab'))) {
      const tab = (b as HTMLElement).dataset.tab ?? '';
      const badge = b.querySelector('.ltab-badge') as HTMLElement | null;
      if (!badge) continue;
      const v = values[tab] ?? null;
      badge.classList.toggle('hidden', v === null);
      badge.textContent = v ?? '';
    }
  }

  /** Chantier 10 — pastille concierge typée par priorité décroissante. */
  refreshConciergeBadge(attn: boolean | number | { prio: 'urgent' | 'action' | 'info'; count?: number }): void {
    const badge = this.el['concierge-badge'];
    badge.classList.remove('prio-urgent', 'prio-action', 'prio-info');
    if (typeof attn === 'object' && attn) {
      badge.classList.toggle('hidden', false);
      badge.classList.add('prio-' + attn.prio);
      badge.textContent = attn.prio === 'info' ? String(attn.count ?? 0) : '!';
      return;
    }
    if (typeof attn === 'number') {
      badge.classList.toggle('hidden', attn === 0);
      badge.classList.add('prio-info');
      badge.textContent = attn < 0 ? '!' : String(attn);
      return;
    }
    badge.classList.toggle('hidden', !attn);
    badge.textContent = '!';
  }

  refreshCouncil(vm: CouncilView): void {
    this.lastCouncil = vm;
    if (this.lodgeTab !== 'council') return;
    this.renderCouncil(vm);
  }
  private renderCouncil(vm: CouncilView): void {
    const interval = CONFIG.councilInterval;
    const examples = [interval, interval * 2, interval * 3].map((d) => 'J' + d).join(', ');
    this.el['cs-pill'].textContent = vm.meetingActive ? 'Réunion J' + vm.day : 'Prochaine : J' + vm.nextMeetingDay;
    this.el['cs-next'].textContent = vm.meetingActive
      ? "Le conseil se réunit aujourd'hui : proposez une résolution, le vote dépend de votre réputation et de la confiance des voisins."
      : 'Réunion tous les ' + interval + ' jours (' + examples + '…). Prochaine réunion : J' + vm.nextMeetingDay + '.';
    this.el['cs-hint'].classList.toggle('hidden', vm.meetingActive);
    const pTitle = this.el['cs-proposals-title'];
    const pList = this.el['cs-proposals'];
    pTitle.classList.toggle('hidden', !vm.meetingActive);
    pList.classList.toggle('hidden', !vm.meetingActive);
    pList.innerHTML = '';
    this.el['cs-proposals-empty'].classList.toggle('hidden', !(vm.meetingActive && vm.proposals.length === 0));
    if (vm.meetingActive) {
      pTitle.textContent = 'Ordre du jour — propositions (' + vm.proposals.length + ')';
      for (const p of vm.proposals) pList.appendChild(this.buildCouncilRow(p, vm.money));
    }
    this.renderCouncilChips(this.el['cs-rules'], this.el['cs-rules-title'], vm.rules, 'Règles de copro en vigueur');
    this.renderCouncilChips(
      this.el['cs-improvements'],
      this.el['cs-improvements-title'],
      vm.improvements,
      'Améliorations réalisées'
    );
    const gm = GameManager.instance;
    if (gm.buildingLevel < CONFIG.buildingMaxLevel) {
      const req = GameRules.levelRequirement(gm.buildingLevel + 1);
      this.el['cs-improvements-title'].textContent +=
        ' — niveau ' + (gm.buildingLevel + 1) + ' : ' + vm.improvements.length + '/' + req.improvements +
        ' améliorations, réputation ≥ ' + req.reputation + ' (actuelle ' + gm.reputation + ')';
    }
  }

  private buildCouncilRow(p: CouncilProposalData, money: number): HTMLElement {
    const meta = COUNCIL_KIND_META[p.kind];
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'cs-row ' + p.kind;
    const kind = document.createElement('span');
    kind.className = 'cs-kind';
    kind.innerHTML = meta.icon;
    kind.title = meta.label;
    const info = document.createElement('div');
    info.className = 'cs-info';
    const title = document.createElement('div');
    title.className = 'cs-title';
    title.textContent = p.title;
    const desc = document.createElement('div');
    desc.className = 'cs-desc';
    desc.textContent = p.description;
    const effects = document.createElement('div');
    effects.className = 'cs-effects';
    if (p.cost > 0) effects.appendChild(deltaSpan(-p.cost, GAUGE_ICONS['g-money'], false));
    if (p.reputation !== 0) effects.appendChild(deltaSpan(p.reputation, GAUGE_ICONS['g-rep'], false));
    if (p.moneyPerDay > 0) effects.appendChild(deltaSpan(p.moneyPerDay, GAUGE_ICONS['g-money'] + '/j', false));
    if (p.calm) effects.appendChild(tagSpan('doléances moins vives', 'calm'));
    if (p.trustAll > 0) effects.appendChild(tagSpan('+' + p.trustAll + ' confiance des voisins', 'handshake'));
    if (p.kind === 'improvement') effects.appendChild(tagSpan('Compte pour le niv. immeuble', 'building'));
    if (p.work) {
      const wm = WORK_ELEMENT_META[p.work.element];
      effects.appendChild(tagSpan(wm.icon + ' ' + wm.label + ' niv. ' + p.work.level + '/3'));
    }
    info.append(title, desc, effects);
    const go = document.createElement('span');
    go.className = 'cs-go';
    go.textContent = 'Proposer';
    row.append(kind, info, go);
    row.disabled = p.cost > money;
    if (row.disabled) row.title = 'Fonds insuffisants (' + p.cost + ' F requis)';
    row.onclick = () => this.cb.onCouncilPropose(p.id);
    return row;
  }

  private renderContract(vm: ContractView): void {
    const box = this.el['ag-contract'];
    box.innerHTML = '';
    if (vm.active) {
      const c = vm.active;
      const card = document.createElement('div');
      card.className = 'contract-card active';
      const t = document.createElement('div');
      t.className = 'contract-title';
      t.textContent = c.def.title;
      const d = document.createElement('div');
      d.className = 'contract-desc';
      d.textContent = c.def.description;
      const bar = document.createElement('div');
      bar.className = 'qb-bar';
      const fill = document.createElement('div');
      fill.className = 'qb-bar-fill';
      fill.style.width = Math.min(100, Math.round((c.progress / c.def.target.value) * 100)) + '%';
      bar.appendChild(fill);
      const prog = document.createElement('div');
      prog.className = 'contract-progress';
      const deadline = GameRules.nextCouncilDay(GameManager.instance.day);
      prog.textContent = 'Progression : ' + c.progress + ' / ' + c.def.target.value + ' · Fin : J' + deadline;
      card.append(t, d, bar, prog);
      box.appendChild(card);
    } else if (vm.offered.length) {
      for (const c of vm.offered) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'contract-card offer';
        const head = document.createElement('div');
        head.className = 'contract-head';
        const t = document.createElement('div');
        t.className = 'contract-title';
        t.textContent = c.title;
        const pick = document.createElement('span');
        pick.className = 'contract-pick';
        pick.textContent = 'Choisir';
        head.append(t, pick);
        const d = document.createElement('div');
        d.className = 'contract-desc';
        d.innerHTML =
          c.description +
          ' — +' + c.rewardMoney + ' ' + decoIcon('money', 'ico-xs') +
          ', +' + c.rewardReputation + ' ' + decoIcon('reputation', 'ico-xs') + ' si réussi';
        b.append(head, d);
        b.onclick = () => this.cb.onContractChoose(c.id);
        box.appendChild(b);
      }
    } else {
      const e = document.createElement('div');
      e.className = 'lodge-empty';
      e.textContent = 'Aucun contrat proposé cette semaine.';
      box.appendChild(e);
    }
  }

  private renderImmeuble(vm: ImmeubleView): void {
    this.el['im-day'].textContent = 'J' + GameManager.instance.day;
    const levelEl = this.el['im-level'];
    levelEl.innerHTML = '';
    const badge = document.createElement('img');
    badge.className = 'im-level-badge';
    badge.src = ArtLoader.base() + 'sprites/badge_lvl' + GameRules.clampLevel(vm.level) + '.png';
    badge.alt = '';
    const lvlTxt = document.createElement('span');
    lvlTxt.innerHTML =
      decoIcon('building', 'ico-sm') + ' Niveau ' + vm.level + ' · ' + vm.levelName +
      ' — étages ouverts : ' + vm.floorsUnlocked + '/' + vm.floorsTotal;
    levelEl.append(badge, lvlTxt);
    const cleanPct = vm.cleanMax > 0 ? Math.round((vm.clean / vm.cleanMax) * 100) : 0;
    const cleanFill = this.el['im-clean-fill'] as HTMLElement;
    cleanFill.style.width = Math.max(4, cleanPct) + '%';
    cleanFill.classList.toggle('low', GameRules.isInsalubrious(vm.clean) || GameRules.cleanWarning(vm.clean, vm.level));
    this.el['im-clean-label'].innerHTML =
      decoIcon('upkeep', 'ico-xs') + ' Propreté : ' + vm.clean + ' / ' + vm.cleanMax +
      (GameRules.isInsalubrious(vm.clean) ? ' — INSALUBRE !' : '');
    if (vm.nextLevel) {
      const n = vm.nextLevel;
      this.el['im-next'].textContent =
        'Niveau ' + n.level + ' : réputation ' + n.haveReputation + '/' + n.reputation +
        ' · améliorations votées ' + n.haveImprovements + '/' + n.improvements +
        (n.canUp ? ' — conditions réunies !' : '');
    } else {
      this.el['im-next'].textContent = 'Niveau max atteint (' + vm.levelName + ').';
    }
    this.el['im-life'].innerHTML =
      'Label : ' + vm.labelText +
      ' · ' + decoIcon('shield', 'ico-xs') + ' sécurité ' + Math.round(vm.security) +
      ' · ' + decoIcon('sound', 'ico-xs') + ' bruit moyen ' + Math.round(vm.avgNoise);
    const statusIcon: Record<ApartmentStatus, string> = {
      present: decoIcon('home', 'ico-sm'),
      work: decoIcon('briefcase', 'ico-sm'),
      vacation: decoIcon('sun_vac', 'ico-sm'),
      vacant: decoIcon('door', 'ico-sm'),
      locked: decoIcon('lock', 'ico-sm')
    };
    const statusFr: Record<ApartmentStatus, string> = {
      present: 'Présent',
      work: 'Au travail',
      vacation: 'En vacances',
      vacant: 'Vacant',
      locked: 'Verrouillé'
    };
    renderCandidateOffers(this.el, () => this.cb, vm.candidateOffers ?? []);
    renderLodgeUpgrades(this.el, () => this.cb, vm.lodgeUpgrades ?? []);
    const apts = this.el['im-apts'];
    apts.innerHTML = '';
    const sortedApts = [...vm.apartments].sort((a, b) => a.label.localeCompare(b.label, 'fr', { numeric: true }));
    for (const a of sortedApts) {
      const row = document.createElement('div');
      row.className = 'im-apt ' + a.status;
      if (a.status !== 'locked' && (a.morale < 20 || a.liked < 20)) row.classList.add('low');
      const ic = document.createElement('span');
      ic.innerHTML = statusIcon[a.status] ?? decoIcon('home', 'ico-sm');
      const info = document.createElement('div');
      info.className = 'im-apt-info';
      const name = document.createElement('div');
      name.className = 'im-apt-name';
      name.textContent = a.label + ' · ' + a.name + (a.hasQuest ? ' · !' : '');
      const sub = document.createElement('div');
      sub.className = 'im-apt-sub';
      if (a.status === 'locked') {
        const floorMatch = /^(\d+)/.exec(a.label);
        const unlockLvl = floorMatch ? Number(floorMatch[1]) + 1 : 2;
        sub.innerHTML = '<span class="im-stat">Verrouillé</span> · <span class="im-stat">Débloqué au niveau ' + unlockLvl + '</span>';
      } else {
        const parts: string[] = [
          '<span class="im-stat">' + (statusFr[a.status] ?? a.status) + '</span>',
          '<span class="im-stat">' + GameRules.trustLabel(a.trust) + '</span>',
          '<span class="im-stat">' + decoIcon('morale', 'ico-xs') + ' ' + Math.round(a.morale) + '</span>',
          '<span class="im-stat">' + decoIcon('heart', 'ico-xs') + ' ' + Math.round(a.liked) + '</span>'
        ];
        if (a.job) parts.push('<span class="im-stat">' + decoIcon('briefcase', 'ico-xs') + ' ' + a.job + '</span>');
        if (a.rest !== undefined) parts.push('<span class="im-stat">' + decoIcon('sleep', 'ico-xs') + ' ' + Math.round(a.rest) + (a.career ? ' · ' + a.career : '') + '</span>');
        else if (a.career) parts.push('<span class="im-stat">' + a.career + '</span>');
        if (a.flags && a.flags.length) parts.push('<span class="im-stat">' + a.flags.join(' ') + '</span>');
        sub.innerHTML = parts.join(' · ');
      }
      info.append(name, sub);
      row.append(ic, info);
      apts.appendChild(row);
    }
    this.el['im-maint'].innerHTML =
      decoIcon('upkeep', 'ico-xs') + ' Entretien aujourd’hui : ' + vm.maintenanceDone + '/' + vm.maintenanceMax +
      ' tâches traitées — les autres se reportent ou se délèguent (société de nettoyage, Standard).';
    const skills = this.el['im-skills'];
    skills.innerHTML = '';
    for (const sk of vm.skills) {
      const row = document.createElement('div');
      row.className = 'skill-row';
      const head = document.createElement('div');
      head.className = 'skill-head';
      head.textContent = sk.name + ' — niv. ' + sk.level + (sk.nextXp ? ' (' + sk.xp + '/' + sk.nextXp + ' XP)' : ' (max)');
      const lbl = document.createElement('div');
      lbl.className = 'skill-label';
      lbl.textContent = sk.nextLabel
        ? (sk.level === 0 ? 'Aucun bonus actif · ' : '') + 'Prochain palier (niv. ' + (sk.level + 1) + ') : ' + sk.nextLabel
        : 'Niveau max atteint';
      row.append(head, lbl);
      skills.appendChild(row);
    }
  }

  private renderClues(): void {
    const gm = GameManager.instance;
    const clues = this.lastClues ?? gm.clues;
    this.el['cl-count'].textContent = clues.length > 0 ? String(clues.length) : '';
    this.el['cl-count'].classList.toggle('hidden', clues.length === 0);
    const list = this.el['cl-list'];
    list.innerHTML = '';
    this.el['cl-empty'].classList.toggle('hidden', clues.length > 0);
    for (const c of clues) {
      const item = document.createElement('div');
      item.className = 'cl-item';
      item.innerHTML = decoIcon('clues', 'ico-xs') + ' ';
      item.appendChild(document.createTextNode(c));
      list.appendChild(item);
    }
    (this.el['btn-reveal-clue'] as HTMLButtonElement).classList.toggle('hidden', !this.canReveal);
  }

  /** Sélecteur de palier (prix = délai) + boutons spécialistes au coût du palier choisi. */
  private renderSpecCall(): void {
    const gm = GameManager.instance;
    const items = this.lastItems ?? [];
    const tiers = this.el['ph-spec-tiers'];
    tiers.innerHTML = '';
    for (const tier of ['eco', 'standard', 'urgence'] as SpecialistTier[]) {
      const meta = SPECIALIST_TIER_META[tier];
      const cost = GameRules.specialistTierCost(tier);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ph-tier-btn' + (tier === this.specTier ? ' active' : '');
      b.dataset.tier = tier;
      b.innerHTML = '';
      const name = document.createElement('span');
      name.innerHTML = specialistTierIcon(tier) + ' ' + meta.label;
      const sub = document.createElement('span');
      sub.className = 'tier-sub';
      sub.innerHTML = '-' + cost + ' ' + decoIcon('money', 'ico-xs') + ' · ' + meta.hint;
      b.append(name, sub);
      b.disabled = gm.money < cost;
      if (b.disabled) b.title = 'Fonds insuffisants (' + cost + ' F requis)';
      b.onclick = () => {
        this.specTier = tier;
        this.renderSpecCall();
        if (this.lastItems) this.renderPhoneQuests(this.lastItems);
      };
      tiers.appendChild(b);
    }
    for (const b of Array.from(this.el['ph-spec'].querySelectorAll('.ph-spec-btn[data-kind]'))) {
      const btn = b as HTMLButtonElement;
      const kind = btn.dataset.kind as SpecialistKind;
      const meta = SPECIALIST_KIND_META[kind];
      const cost = kind === 'nettoyage' ? CONFIG.cleaningCompanyCost : GameRules.specialistTierCost(this.specTier);
      const alreadyPlanned = gm.specialists.some((s) => s.kind === kind);
      const hasMatchingQuest = kind === 'nettoyage' || items.some((it) => it.quest.data.specialist === kind);
      btn.innerHTML =
        specialistKindIcon(kind) + ' ' + meta.label + ' · -' + cost + ' ' + decoIcon('money', 'ico-xs') +
        (alreadyPlanned ? ' (déjà prévu)' : '');
      if (alreadyPlanned) {
        btn.disabled = true;
        btn.title = meta.label + ' déjà programmé.';
      } else if (!hasMatchingQuest) {
        btn.disabled = true;
        btn.title = 'Aucune doléance de ce domaine en attente.';
      } else if (gm.money < cost) {
        btn.disabled = true;
        btn.title = 'Fonds insuffisants (' + cost + ' F requis)';
      } else {
        btn.disabled = false;
        btn.title = 'Intervention ' + SPECIALIST_TIER_META[this.specTier].hint;
      }
    }
  }

  private emptyInto(box: HTMLElement, text: string): void {
    const d = document.createElement('div');
    d.className = 'lodge-empty';
    d.textContent = text;
    box.appendChild(d);
  }

  /** Doléances en attente qu'un spécialiste peut traiter : appel lié à la quête. */
  private renderPhoneQuests(items: LodgeItem[]): void {
    const gm = GameManager.instance;
    const linked = items.filter((it) => it.quest.data.specialist);
    this.el['ph-quests-title'].textContent = 'Doléances à confier à un spécialiste (' + linked.length + ')';
    const list = this.el['ph-quests'];
    list.innerHTML = '';
    if (linked.length === 0) return this.emptyInto(list, 'Aucune doléance ne requiert un spécialiste pour l’instant.');
    for (const it of linked) {
      const kind = it.quest.data.specialist as SpecialistKind;
      const meta = SPECIALIST_KIND_META[kind];
      const already = gm.specialists.some((s) => s.kind === kind && (!s.questId || s.questId === it.quest.data.id));
      const row = document.createElement('div');
      row.className = 'ph-quest-row';
      const info = document.createElement('div');
      info.className = 'ph-quest-info';
      const title = document.createElement('div');
      title.className = 'ph-quest-title';
      title.textContent = it.quest.data.title;
      const sub = document.createElement('div');
      sub.className = 'ph-quest-sub';
      sub.textContent = (it.aptLabel !== '—' ? 'Appart ' + it.aptLabel + ' · ' : '') + it.who;
      info.append(title, sub);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ph-quest-call';
      const cost = GameRules.specialistTierCost(this.specTier);
      btn.innerHTML = already
        ? specialistKindIcon(kind) + ' Prévu'
        : specialistKindIcon(kind) + ' Appeler (-' + cost + ' ' + decoIcon('money', 'ico-xs') + ')';
      btn.title = already ? meta.label + ' déjà appelé' : meta.label + ' · palier ' + SPECIALIST_TIER_META[this.specTier].label;
      btn.disabled = already || gm.money < cost;
      btn.onclick = () => this.cb.onCallSpecialist(kind, this.specTier, it.quest.data.id);
      row.append(info, btn);
      list.appendChild(row);
    }
  }

  private renderSpecialistsPending(): void {
    const gm = GameManager.instance;
    const box = this.el['ph-spec-pending'];
    box.innerHTML = '';
    const sorted = [...gm.specialists].sort((a, b) => a.arrivalDay - b.arrivalDay);
    if (sorted.length === 0) this.emptyInto(box, 'Aucune intervention planifiée.');
    for (const s of sorted) {
      const d = document.createElement('div');
      d.className = 'ph-spec-pending';
      const kindMeta = SPECIALIST_KIND_META[s.kind];
      const questTitle = s.questId ? gm.questById(s.questId)?.title : undefined;
      d.innerHTML = specialistTierIcon(s.tier ?? 'standard') + ' J' + s.arrivalDay + ' · ' + specialistKindIcon(s.kind) + ' ';
      d.appendChild(document.createTextNode(kindMeta.label + (questTitle ? ' « ' + questTitle + ' »' : '')));
      box.appendChild(d);
    }
    const loanBtn = this.el['btn-loan'] as HTMLButtonElement;
    loanBtn.disabled = !!gm.loan;
    loanBtn.innerHTML = gm.loan
      ? decoIcon('bank', 'ico-sm') + ' Crédit en cours : encore ' + gm.loan.remaining + ' ' + decoIcon('money', 'ico-xs') + ' à rembourser (3/jour)'
      : decoIcon('bank', 'ico-sm') + ' Emprunter 30 ' + decoIcon('money', 'ico-xs') + ' (remboursé 3/jour pendant 10 jours)';
  }

  private renderCouncilChips(list: HTMLElement, titleEl: HTMLElement, items: CouncilProposalData[], label: string): void {
    titleEl.textContent = label + ' (' + items.length + ')';
    list.innerHTML = '';
    if (items.length === 0) return this.emptyInto(list, 'Aucune pour l’instant.');
    for (const p of items) {
      const chip = document.createElement('div');
      chip.className = 'cs-chip ' + p.kind;
      chip.innerHTML = COUNCIL_KIND_META[p.kind].icon + ' ';
      chip.appendChild(document.createTextNode(p.title));
      list.appendChild(chip);
    }
  }

  private renderAgenda(vm: AgendaView, _items: LodgeItem[]): void {
    this.lastProgressKey = '';
    this.refreshAgendaProgress(vm.progress, vm.phase, vm.day);
    this.renderProactiveActions();
    this.renderPlanning(vm.planning, vm.overdue ?? [], vm.progress);
    this.renderSpecialists(vm.planning);
  }

  /** Grille de l'emploi du temps (jours x créneaux) — déléguée à PlanningView. */
  private renderPlanning(planning: PlanningDayView[], overdue: ScheduleEntryView[], progress = 0): void {
    this.planning.render(planning, overdue, progress);
  }

  /** Interventions de spécialistes prévues, par jour (état vide unique si aucune intervention). */
  private renderSpecialists(planning: PlanningDayView[]): void {
    const gm = GameManager.instance;
    const box = this.el['ag-spec'];
    box.innerHTML = '';
    const activeDays = planning.filter((d) => d.specialists.length > 0);
    const scrollHint = this.el['agenda']?.querySelector('.ag-scroll-hint') as HTMLElement | null;
    if (scrollHint) scrollHint.classList.toggle('hidden', activeDays.length === 0);
    if (activeDays.length === 0) {
      this.emptyInto(box, 'Aucune intervention de spécialiste prévue.');
      return;
    }
    for (const d of activeDays) {
      const row = document.createElement('div');
      row.className = 'ag-plan-day';
      const label = document.createElement('span');
      label.className = 'ag-plan-day-label';
      const diff = d.day - gm.day;
      const sub = diff === 0 ? 'Aujourd’hui' : diff === 1 ? 'Demain' : 'Dans ' + diff + ' j';
      label.textContent = 'J' + d.day + ' · ' + sub;
      row.appendChild(label);
      for (const s of d.specialists) row.appendChild(this.buildSpecChip(s));
      box.appendChild(row);
    }
  }

  private buildSpecChip(s: SpecialistSave): HTMLElement {
    const gm = GameManager.instance;
    const kindMeta = SPECIALIST_KIND_META[s.kind];
    const tierMeta = SPECIALIST_TIER_META[s.tier ?? 'standard'];
    const chip = document.createElement('span');
    chip.className = 'ag-plan-item';
    const questTitle = s.questId ? gm.questById(s.questId)?.title : undefined;
    chip.innerHTML = specialistTierIcon(s.tier ?? 'standard') + ' ' + specialistKindIcon(s.kind) + ' ';
    chip.appendChild(document.createTextNode(kindMeta.label + (questTitle ? ' « ' + questTitle + ' »' : '')));
    chip.title = 'Intervention J' + s.arrivalDay + ' · palier ' + tierMeta.label;
    return chip;
  }

  private renderPhoneItems(items: LodgeItem[]): void {
    const gm = GameManager.instance;
    const unplanned = items.filter((it) => !gm.schedule.some((e) => e.questId === it.quest.data.id));
    this.el['ph-count'].textContent = unplanned.length + (unplanned.length > 1 ? ' appels' : ' appel');
    const list = this.el['ph-items'];
    list.innerHTML = '';
    this.el['ph-empty'].classList.toggle('hidden', unplanned.length > 0);
    for (const it of unplanned) list.appendChild(this.buildPhoneRow(it));
    this.renderPhoneQuests(items);
  }

  private buildPhoneRow(it: LodgeItem): HTMLElement {
    const q = it.quest.data;
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'ph-row' + (it.urgent ? ' urgent' : '') + (it.mystery ? ' mystery' : '');
    const avatar = document.createElement('div');
    avatar.className = 'ph-avatar';
    const img = document.createElement('img');
    const sprite = it.mystery
      ? 'marker_' + q.id
      : !it.quest.apartment
        ? 'marker_' + (q.marker ?? 'facture')
        : 'portrait_' + (it.quest.apartment.resident?.id ?? q.residentId);
    img.src = ArtLoader.base() + 'sprites/' + sprite + '.png';
    img.alt = '';
    avatar.appendChild(img);
    const info = document.createElement('div');
    info.className = 'ph-info';
    const name = document.createElement('div');
    name.className = 'ph-name';
    name.textContent = it.mystery ? 'Numéro masqué' : it.who;
    const sub = document.createElement('div');
    sub.className = 'ph-sub';
    const loc =
      it.aptLabel !== '—' ? (it.quest.apartment ? 'Appart ' + it.aptLabel : it.aptLabel) + ' · ' : '';
    const dl = deadlineLabel(it.quest, GameManager.instance.day);
    sub.textContent = loc + q.title + (dl ? ' \u00b7 ' + dl : '');
    info.append(name, sub);
    const answer = document.createElement('span');
    answer.className = 'ph-answer';
    answer.textContent = 'Décrocher';
    row.append(avatar, info, answer);
    row.onclick = () => this.cb.onLodgeOpen(it.quest);
    return row;
  }
}
