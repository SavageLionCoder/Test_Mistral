import { ArtLoader } from '../utils/ArtLoader';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { COUNCIL_KIND_META, PHASE_META, PHASE_ORDER, freeTimeLabel } from './ux';
import { deltaSpan, tagSpan } from './domHelpers';
import type { ApartmentStatus, CouncilProposalData, CouncilView, SpecialistKind } from '../core/types';
import type { DayPhase } from '../core/TimeSystem';
import type { AgendaView, ContractView, ImmeubleView, LodgeItem, LodgeTab, MaintenanceView, UICallbacks } from './viewModels';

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

  constructor(private el: Record<string, HTMLElement>) {}

  init(cb: UICallbacks): void {
    this.cb = cb;
    (this.el['btn-lodge-close'] as HTMLButtonElement).onclick = () => cb.onLodgeClose();
    this.el['lodge-backdrop'].onclick = () => cb.onLodgeClose();
    for (const b of Array.from(this.el['lodge-tabs'].querySelectorAll('.ltab'))) {
      (b as HTMLButtonElement).onclick = () => this.switchTab((b as HTMLElement).dataset.tab as LodgeTab);
    }
    (this.el['btn-loan'] as HTMLButtonElement).onclick = () => cb.onTakeLoan();
    (this.el['btn-reveal-clue'] as HTMLButtonElement).onclick = () => cb.onRevealClue();
    for (const b of Array.from(this.el['lodge'].querySelectorAll('.ph-spec-btn[data-kind]'))) {
      (b as HTMLButtonElement).onclick = () => cb.onCallSpecialist((b as HTMLElement).dataset.kind as SpecialistKind);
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

  showAgenda(vm: AgendaView, items: LodgeItem[]): void {
    this.lastAgenda = { vm, items };
    this.lastItems = items;
    this.showLodge('agenda');
  }

  showPhone(items: LodgeItem[]): void {
    this.lastItems = items;
    this.showLodge('phone');
  }

  showCouncil(vm: CouncilView): void {
    this.lastCouncil = vm;
    this.showLodge('council');
  }

  showImmeuble(vm: ImmeubleView): void {
    this.lastImmeuble = vm;
    this.showLodge('immeuble');
  }

  setContract(vm: ContractView): void {
    this.lastContract = vm;
    if (this.lodgeTab === 'agenda') this.renderContract(vm);
  }

  setClues(clues: string[], canReveal: boolean): void {
    this.lastClues = clues;
    this.canReveal = canReveal;
    if (this.lodgeTab === 'clues') this.renderClues();
  }

  hideLodge(): void {
    this.lodgeTab = null;
    this.el['lodge'].classList.add('hidden');
    this.el['lodge-backdrop'].classList.add('hidden');
  }

  isLodgeOpen(): boolean {
    return this.lodgeTab !== null;
  }

  get openTab(): LodgeTab | null {
    return this.lodgeTab;
  }

  refreshLodgeItems(items: LodgeItem[]): void {
    this.lastItems = items;
    if (this.lodgeTab === 'agenda') this.renderAgendaItems(items);
    else if (this.lodgeTab === 'phone') this.renderPhoneItems(items);
  }

  refreshAgendaProgress(progress: number, phase: DayPhase, day: number): void {
    if (this.lodgeTab !== 'agenda') return;
    const meta = PHASE_META[phase];
    this.el['ag-day'].textContent = meta.icon + ' J' + day + ' · ' + meta.label;
    (this.el['ag-progress-fill'] as HTMLElement).style.width = Math.round(progress * 100) + '%';
    for (const row of Array.from(this.el['ag-routines'].children)) {
      row.classList.toggle('current', (row as HTMLElement).dataset.phase === phase);
    }
  }

  refreshConciergeBadge(attn: boolean): void {
    this.el['concierge-badge'].classList.toggle('hidden', !attn);
  }

  refreshAp(gm: GameManager): void {
    this.el['ap-val'].textContent = String(gm.actionPoints);
    this.el['ap-pill'].classList.toggle('critical', gm.actionPoints <= 3);
  }

  refreshCouncil(vm: CouncilView): void {
    this.lastCouncil = vm;
    if (this.lodgeTab !== 'council') return;
    this.renderCouncil(vm);
  }
  private renderCouncil(vm: CouncilView): void {
    this.el['cs-pill'].textContent = vm.meetingActive ? 'Réunion J' + vm.day : 'Prochaine : J' + vm.nextMeetingDay;
    this.el['cs-next'].textContent = vm.meetingActive
      ? "Le conseil se réunit aujourd'hui : proposez une résolution, le vote dépend de votre réputation et de la confiance des voisins."
      : 'Réunion tous les 7 jours (J7, J14, J21…). Prochaine réunion : jour ' + vm.nextMeetingDay + '.';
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
  }

  private buildCouncilRow(p: CouncilProposalData, money: number): HTMLElement {
    const meta = COUNCIL_KIND_META[p.kind];
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'cs-row ' + p.kind;
    const kind = document.createElement('span');
    kind.className = 'cs-kind';
    kind.textContent = meta.icon;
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
    if (p.cost > 0) effects.appendChild(deltaSpan(-p.cost, '💰', false));
    if (p.reputation !== 0) effects.appendChild(deltaSpan(p.reputation, '⭐', false));
    if (p.moneyPerDay > 0) effects.appendChild(deltaSpan(p.moneyPerDay, '💰/jour', false));
    if (p.calm) effects.appendChild(tagSpan('😌 doléances moins vives'));
    if (p.trustAll > 0) effects.appendChild(tagSpan('🤝 +' + p.trustAll + ' confiance des voisins'));
    info.append(title, desc, effects);
    const go = document.createElement('span');
    go.className = 'cs-go';
    go.textContent = 'Proposer';
    row.append(kind, info, go);
    row.disabled = p.cost > money;
    if (row.disabled) row.title = 'Fonds insuffisants (' + p.cost + ' 💰 requis)';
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
      prog.textContent = 'Progression : ' + c.progress + ' / ' + c.def.target.value;
      card.append(t, d, bar, prog);
      box.appendChild(card);
    } else if (vm.offered.length) {
      for (const c of vm.offered) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'contract-card offer';
        const t = document.createElement('div');
        t.className = 'contract-title';
        t.textContent = c.title;
        const d = document.createElement('div');
        d.className = 'contract-desc';
        d.textContent = c.description + ' — +' + c.rewardMoney + ' 💰, +' + c.rewardReputation + ' ⭐ si réussi';
        b.append(t, d);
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
    const statusIcon: Record<ApartmentStatus, string> = { present: '🏠', work: '💼', vacation: '🏖️', vacant: '🚪' };
    const apts = this.el['im-apts'];
    apts.innerHTML = '';
    for (const a of vm.apartments) {
      const row = document.createElement('div');
      row.className = 'im-apt ' + a.status;
      const ic = document.createElement('span');
      ic.textContent = statusIcon[a.status] ?? '🏠';
      const info = document.createElement('div');
      info.className = 'im-apt-info';
      const name = document.createElement('div');
      name.className = 'im-apt-name';
      name.textContent = a.label + ' · ' + a.name + (a.hasQuest ? ' · !' : '');
      const sub = document.createElement('div');
      sub.className = 'im-apt-sub';
      sub.textContent = a.status + ' · ' + GameRules.trustLabel(a.trust);
      info.append(name, sub);
      row.append(ic, info);
      apts.appendChild(row);
    }
    const areas = this.el['im-areas'];
    areas.innerHTML = '';
    for (const ar of vm.areas) {
      const row = document.createElement('div');
      row.className = 'area-row';
      const name = document.createElement('div');
      name.className = 'area-name';
      name.textContent = ar.name + ' (' + Math.round(ar.condition) + ')';
      const bar = document.createElement('div');
      bar.className = 'qb-bar';
      const fill = document.createElement('div');
      fill.className = 'qb-bar-fill' + (ar.condition < 30 ? ' low' : '');
      fill.style.width = Math.max(4, ar.condition) + '%';
      bar.appendChild(fill);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'round-btn';
      btn.textContent = 'Ronde';
      btn.title = 'Ronde de maintenance : -2 PA, -3 💰, +40 condition';
      btn.onclick = () => this.cb.onRound(ar.id);
      row.append(name, bar, btn);
      areas.appendChild(row);
    }
    const ft = this.el['im-freetime'];
    ft.textContent = freeTimeLabel(vm.freeTime);
    ft.classList.toggle('free', vm.freeTime);
    const tasks = this.el['im-tasks'];
    tasks.innerHTML = '';
    for (const t of vm.tasks) tasks.appendChild(this.buildTaskRow(t));
    const skills = this.el['im-skills'];
    skills.innerHTML = '';
    for (const sk of vm.skills) {
      const row = document.createElement('div');
      row.className = 'skill-row';
      const head = document.createElement('div');
      head.className = 'skill-head';
      head.textContent = sk.icon + ' ' + sk.name + ' — niv. ' + sk.level + (sk.nextXp ? ' (' + sk.xp + '/' + sk.nextXp + ' XP)' : ' (max)');
      const lbl = document.createElement('div');
      lbl.className = 'skill-label';
      lbl.textContent = sk.nextLabel ?? 'Niveau max atteint';
      row.append(head, lbl);
      skills.appendChild(row);
    }
  }

  private buildTaskRow(t: MaintenanceView): HTMLElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'task-btn';
    const ic = document.createElement('span');
    ic.className = 'task-icon';
    ic.textContent = t.icon;
    const info = document.createElement('div');
    info.className = 'task-info';
    const name = document.createElement('div');
    name.className = 'task-name';
    name.textContent = t.name + ' ';
    const area = document.createElement('span');
    area.className = 'task-area';
    area.textContent = '(' + t.areaName + ')';
    name.appendChild(area);
    const cost = document.createElement('div');
    cost.className = 'task-cost';
    cost.textContent =
      '-' + t.ap + ' PA' + (t.money > 0 ? ' · -' + t.money + ' 💰' : '') + ' · +' + t.restore + ' 🧹';
    info.append(name, cost);
    const go = document.createElement('span');
    go.className = 'task-go';
    go.textContent = 'Faire';
    btn.append(ic, info, go);
    btn.disabled = !t.canDo;
    if (!t.canDo && t.reason) btn.title = t.reason;
    btn.onclick = () => this.cb.onMaintenance(t.id);
    return btn;
  }

  private renderClues(): void {
    const gm = GameManager.instance;
    const clues = this.lastClues ?? gm.clues;
    this.el['cl-count'].textContent = String(clues.length);
    const list = this.el['cl-list'];
    list.innerHTML = '';
    this.el['cl-empty'].classList.toggle('hidden', clues.length > 0);
    for (const c of clues) {
      const item = document.createElement('div');
      item.className = 'cl-item';
      item.textContent = '🔎 ' + c;
      list.appendChild(item);
    }
    (this.el['btn-reveal-clue'] as HTMLButtonElement).classList.toggle('hidden', !this.canReveal);
  }

  private renderSpecialistsPending(): void {
    const gm = GameManager.instance;
    const box = this.el['ph-spec-pending'];
    box.innerHTML = '';
    for (const s of gm.specialists) {
      const d = document.createElement('div');
      d.className = 'ph-spec-pending';
      d.textContent = '🗓️ Intervention prévue au jour ' + s.arrivalDay + ' (' + s.kind + ')';
      box.appendChild(d);
    }
    const loanBtn = this.el['btn-loan'] as HTMLButtonElement;
    loanBtn.disabled = !!gm.loan;
    loanBtn.textContent = gm.loan
      ? '💳 Crédit en cours : encore ' + gm.loan.remaining + ' 💰 à rembourser (3/jour)'
      : '💳 Emprunter 30 💰 (remboursé 3/jour pendant 10 jours)';
  }

  private renderCouncilChips(
    list: HTMLElement,
    titleEl: HTMLElement,
    items: CouncilProposalData[],
    label: string
  ): void {
    titleEl.textContent = label + ' (' + items.length + ')';
    list.innerHTML = '';
    for (const p of items) {
      const chip = document.createElement('div');
      chip.className = 'cs-chip ' + p.kind;
      chip.textContent = COUNCIL_KIND_META[p.kind].icon + ' ' + p.title;
      list.appendChild(chip);
    }
  }

  private renderAgenda(vm: AgendaView, items: LodgeItem[]): void {
    this.refreshAgendaProgress(vm.progress, vm.phase, vm.day);
    const routines = this.el['ag-routines'];
    routines.innerHTML = '';
    for (const ph of PHASE_ORDER) {
      const m = PHASE_META[ph];
      const row = document.createElement('div');
      row.className = 'ag-routine' + (ph === vm.phase ? ' current' : '');
      row.dataset.phase = ph;
      const icon = document.createElement('span');
      icon.className = 'ag-routine-icon';
      icon.textContent = m.icon;
      const txt = document.createElement('div');
      const name = document.createElement('div');
      name.className = 'ag-routine-name';
      name.textContent = m.label;
      const duty = document.createElement('div');
      duty.className = 'ag-routine-duty';
      duty.textContent = m.duty;
      txt.append(name, duty);
      row.append(icon, txt);
      routines.appendChild(row);
    }
    this.renderAgendaItems(items);
  }

  private renderAgendaItems(items: LodgeItem[]): void {
    this.el['ag-items-title'].textContent = 'Rendez-vous (' + items.length + ')';
    const list = this.el['ag-items'];
    list.innerHTML = '';
    this.el['ag-empty'].classList.toggle('hidden', items.length > 0);
    for (const it of items) list.appendChild(this.buildAgendaRow(it));
  }

  private renderPhoneItems(items: LodgeItem[]): void {
    this.el['ph-count'].textContent = items.length + (items.length > 1 ? ' appels' : ' appel');
    const list = this.el['ph-items'];
    list.innerHTML = '';
    this.el['ph-empty'].classList.toggle('hidden', items.length > 0);
    for (const it of items) list.appendChild(this.buildPhoneRow(it));
  }

  private buildAgendaRow(it: LodgeItem): HTMLElement {
    const q = it.quest.data;
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'ag-row' + (it.urgent ? ' urgent' : '') + (it.mystery ? ' mystery' : '');
    const apt = document.createElement('span');
    apt.className = 'ag-apt';
    apt.textContent = it.aptLabel;
    const info = document.createElement('div');
    info.className = 'ag-info';
    const title = document.createElement('div');
    title.className = 'ag-title';
    title.textContent = q.title + (it.mystery ? ' 🔍' : '');
    const sub = document.createElement('div');
    sub.className = 'ag-sub';
    sub.textContent = it.who;
    const bar = document.createElement('div');
    bar.className = 'qb-bar';
    const fill = document.createElement('div');
    fill.className = 'qb-bar-fill';
    const crit = it.quest.apartment?.criticality ?? 0;
    fill.style.width = Math.max(4, Math.round((1 - crit) * 100)) + '%';
    bar.appendChild(fill);
    info.append(title, sub, bar);
    row.append(apt, info);
    row.onclick = () => this.cb.onLodgeOpen(it.quest);
    return row;
  }

  private buildPhoneRow(it: LodgeItem): HTMLElement {
    const q = it.quest.data;
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'ph-row' + (it.urgent ? ' urgent' : '') + (it.mystery ? ' mystery' : '');
    const avatar = document.createElement('div');
    avatar.className = 'ph-avatar';
    const img = document.createElement('img');
    img.src =
      ArtLoader.base() +
      'sprites/' +
      (it.mystery ? 'marker_' + q.id : 'portrait_' + (it.quest.apartment?.resident?.id ?? q.residentId)) +
      '.png';
    img.alt = '';
    avatar.appendChild(img);
    const info = document.createElement('div');
    info.className = 'ph-info';
    const name = document.createElement('div');
    name.className = 'ph-name';
    name.textContent = it.mystery ? 'Numéro masqué' : it.who;
    const sub = document.createElement('div');
    sub.className = 'ph-sub';
    sub.textContent = (it.aptLabel !== '—' ? 'Appart ' + it.aptLabel + ' · ' : '') + q.title;
    info.append(name, sub);
    const answer = document.createElement('span');
    answer.className = 'ph-answer';
    answer.textContent = 'Décrocher';
    row.append(avatar, info, answer);
    row.onclick = () => this.cb.onLodgeOpen(it.quest);
    return row;
  }
}
