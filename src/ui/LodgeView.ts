import { ArtLoader } from '../utils/ArtLoader';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { CONFIG, SPECIALIST_KIND_META, SPECIALIST_TIER_META } from '../core/GameConfig';
import { COUNCIL_KIND_META, PHASE_META, PHASE_ORDER, WORK_ELEMENT_META } from './ux';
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

  setPlanning(planning: PlanningDayView[]): void {
    if (this.lastAgenda) this.lastAgenda.vm = { ...this.lastAgenda.vm, planning };
    if (this.lodgeTab === 'agenda' && this.lastAgenda) this.renderPlanning(this.lastAgenda.vm.planning, this.lastAgenda.vm.overdue, this.lastAgenda.vm.progress);
  }

  /** Mode \u00ab choisir un cr\u00e9neau \u00bb apr\u00e8s le bouton \u00ab Planifier\u2026 \u00bb de la fiche. */
  beginSchedulePick(p: PendingQuest): void {
    this.planning.beginPick(p);
    if (this.lodgeTab === 'agenda' && this.lastAgenda) this.renderAgenda(this.lastAgenda.vm, this.lastAgenda.items);
  }

  clearSchedulePick(): void {
    this.planning.clearPick();
    if (this.lodgeTab === 'agenda' && this.lastAgenda) this.renderAgenda(this.lastAgenda.vm, this.lastAgenda.items);
  }


  hideLodge(): void {
    this.lodgeTab = null;
    this.planning.clearPick();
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
    for (const row of Array.from(this.el['ag-routines'].children)) {
      row.classList.toggle('current', (row as HTMLElement).dataset.phase === phase);
    }
  }

  refreshConciergeBadge(attn: boolean): void {
    this.el['concierge-badge'].classList.toggle('hidden', !attn);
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
      : 'Réunion tous les ' + interval + ' jours (' + examples + '…). Prochaine réunion : jour ' + vm.nextMeetingDay + '.';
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
        ' \u2014 niveau ' + (gm.buildingLevel + 1) + ' : ' + vm.improvements.length + '/' + req.improvements +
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
    if (p.work) {
      const meta = WORK_ELEMENT_META[p.work.element];
      effects.appendChild(tagSpan(meta.icon + ' ' + meta.label + ' niv. ' + p.work.level + '/3'));
    }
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
    const levelEl = this.el['im-level'];
    levelEl.innerHTML = '';
    const badge = document.createElement('img');
    badge.className = 'im-level-badge';
    badge.src = ArtLoader.base() + 'sprites/badge_lvl' + GameRules.clampLevel(vm.level) + '.png';
    badge.alt = '';
    const lvlTxt = document.createElement('span');
    lvlTxt.textContent =
      '\ud83c\udfe2 Niveau ' + vm.level + ' \u00b7 ' + vm.levelName +
      ' \u2014 \u00e9tages ouverts : ' + vm.floorsUnlocked + '/' + vm.floorsTotal;
    levelEl.append(badge, lvlTxt);
    const cleanPct = vm.cleanMax > 0 ? Math.round((vm.clean / vm.cleanMax) * 100) : 0;
    const cleanFill = this.el['im-clean-fill'] as HTMLElement;
    cleanFill.style.width = Math.max(4, cleanPct) + '%';
    cleanFill.classList.toggle('low', GameRules.isInsalubrious(vm.clean) || GameRules.cleanWarning(vm.clean, vm.level));
    this.el['im-clean-label'].textContent =
      '\ud83e\uddf9 Propret\u00e9 : ' + vm.clean + ' / ' + vm.cleanMax + (GameRules.isInsalubrious(vm.clean) ? ' \u2014 INSALUBRE !' : '');
    if (vm.nextLevel) {
      const n = vm.nextLevel;
      this.el['im-next'].textContent =
        'Niveau ' + n.level + ' : r\u00e9putation ' + n.haveReputation + '/' + n.reputation +
        ' \u00b7 am\u00e9liorations vot\u00e9es ' + n.haveImprovements + '/' + n.improvements +
        (n.canUp ? ' \u2014 conditions r\u00e9unies !' : '');
    } else {
      this.el['im-next'].textContent = 'Niveau max atteint (' + vm.levelName + ').';
    }
    this.el['im-life'].textContent =
      'Label : ' + vm.labelText + ' \u00b7 \ud83d\udeee1 s\u00e9curit\u00e9 ' + Math.round(vm.security) + ' \u00b7 \ud83d\udd0a bruit moyen ' + Math.round(vm.avgNoise);
    const statusIcon: Record<ApartmentStatus, string> = { present: '\ud83c\udfe0', work: '\ud83d\udcbc', vacation: '\ud83c\udfd6\ufe0f', vacant: '\ud83d\udeaa', locked: '\ud83d\udd12' };
    const apts = this.el['im-apts'];
    apts.innerHTML = '';
    for (const a of vm.apartments) {
      const row = document.createElement('div');
      row.className = 'im-apt ' + a.status;
      if (a.morale < 20 || a.liked < 20) row.classList.add('low');
      const ic = document.createElement('span');
      ic.textContent = statusIcon[a.status] ?? '🏠';
      const info = document.createElement('div');
      info.className = 'im-apt-info';
      const name = document.createElement('div');
      name.className = 'im-apt-name';
      name.textContent = a.label + ' · ' + a.name + (a.hasQuest ? ' · !' : '');
      const sub = document.createElement('div');
      sub.className = 'im-apt-sub';
      sub.textContent =
        a.status + ' · ' + GameRules.trustLabel(a.trust) +
        ' · 🧠' + Math.round(a.morale) + ' · 🤍' + Math.round(a.liked) +
        (a.job ? ' · 💼 ' + a.job : '') +
        (a.rest !== undefined ? ' · 😴' + Math.round(a.rest) : '') +
        (a.career ? ' · ' + a.career : '') +
        (a.flags && a.flags.length ? ' · ' + a.flags.join(' ') : '');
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
    this.el['im-maint'].textContent =
      '🧹 Entretien aujourd’hui : ' + vm.maintenanceDone + '/' + vm.maintenanceMax + ' tâches traitées — les autres se reportent ou se délèguent (société de nettoyage, Standard).';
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

  /** Sélecteur de palier (prix = délai) + boutons spécialistes au coût du palier choisi. */
  private renderSpecCall(): void {
    const gm = GameManager.instance;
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
      name.textContent = meta.icon + ' ' + meta.label;
      const sub = document.createElement('span');
      sub.className = 'tier-sub';
      sub.textContent = '-' + cost + ' \ud83d\udcb0 \u00b7 ' + meta.hint;
      b.append(name, sub);
      b.disabled = gm.money < cost;
      if (b.disabled) b.title = 'Fonds insuffisants (' + cost + ' \ud83d\udcb0 requis)';
      b.onclick = () => {
        this.specTier = tier;
        this.renderSpecCall();
      };
      tiers.appendChild(b);
    }
    for (const b of Array.from(this.el['ph-spec'].querySelectorAll('.ph-spec-btn[data-kind]'))) {
      const kind = (b as HTMLElement).dataset.kind as SpecialistKind;
      const meta = SPECIALIST_KIND_META[kind];
      const cost = GameRules.specialistTierCost(this.specTier);
      (b as HTMLButtonElement).innerHTML = meta.icon + ' ' + meta.label + ' \u2014 -' + cost + ' \ud83d\udcb0';
      (b as HTMLButtonElement).title = 'Intervention ' + SPECIALIST_TIER_META[this.specTier].hint;
      (b as HTMLButtonElement).disabled = gm.money < cost;
    }
  }

  /** Dolences en attente qu'un spécialiste peut traiter : appel lié à la quête. */
  private renderPhoneQuests(items: LodgeItem[]): void {
    const linked = items.filter((it) => it.quest.data.specialist);
    this.el['ph-quests-title'].textContent =
      'Dolences \u00e0 confier \u00e0 un sp\u00e9cialiste (' + linked.length + ')';
    const list = this.el['ph-quests'];
    list.innerHTML = '';
    for (const it of linked) {
      const kind = it.quest.data.specialist as SpecialistKind;
      const meta = SPECIALIST_KIND_META[kind];
      const row = document.createElement('div');
      row.className = 'ph-quest-row';
      const info = document.createElement('div');
      info.className = 'ph-quest-info';
      const title = document.createElement('div');
      title.className = 'ph-quest-title';
      title.textContent = it.quest.data.title;
      const sub = document.createElement('div');
      sub.className = 'ph-quest-sub';
      sub.textContent = (it.aptLabel !== '\u2014' ? 'Appart ' + it.aptLabel + ' \u00b7 ' : '') + it.who;
      info.append(title, sub);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ph-quest-call';
      const cost = GameRules.specialistTierCost(this.specTier);
      btn.textContent = meta.icon + ' Appeler (-' + cost + ' \ud83d\udcb0)';
      btn.title = meta.label + ' \u00b7 palier ' + SPECIALIST_TIER_META[this.specTier].label;
      btn.disabled = GameManager.instance.money < cost;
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
    for (const s of sorted) {
      const d = document.createElement('div');
      d.className = 'ph-spec-pending';
      const kindMeta = SPECIALIST_KIND_META[s.kind];
      const tierMeta = SPECIALIST_TIER_META[s.tier ?? 'standard'];
      const questTitle = s.questId ? gm.questById(s.questId)?.title : undefined;
      d.textContent =
        tierMeta.icon + ' J' + s.arrivalDay + ' \u00b7 ' + kindMeta.icon + ' ' + kindMeta.label +
        (questTitle ? ' \u00ab ' + questTitle + ' \u00bb' : '');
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
    this.renderPlanning(vm.planning, vm.overdue ?? [], vm.progress);
    this.renderSpecialists(vm.planning);
  }

  /** Planning des interventions sur les 4 prochains jours (J+1..J+4). */
  /** Grille de l'emploi du temps (jours x cr\u00e9neaux) \u2014 d\u00e9l\u00e9gu\u00e9e \u00e0 PlanningView. */
  private renderPlanning(planning: PlanningDayView[], overdue: ScheduleEntryView[], progress = 0): void {
    this.planning.render(planning, overdue, progress);
  }

  /** Interventions de sp\u00e9cialistes pr\u00e9vues, par jour. */
  private renderSpecialists(planning: PlanningDayView[]): void {
    const gm = GameManager.instance;
    const box = this.el['ag-spec'];
    box.innerHTML = '';
    for (const d of planning) {
      const row = document.createElement('div');
      row.className = 'ag-plan-day';
      const label = document.createElement('span');
      label.className = 'ag-plan-day-label';
      label.textContent = 'J' + d.day + (d.day === gm.day ? ' \u00b7 aujourd\u2019hui' : d.day === gm.day + 1 ? ' \u00b7 demain' : '');
      row.appendChild(label);
      if (!d.specialists.length) {
        const empty = document.createElement('span');
        empty.className = 'ag-plan-empty';
        empty.textContent = '\u2014';
        row.appendChild(empty);
      }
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
    chip.textContent = tierMeta.icon + ' ' + kindMeta.icon + ' ' + kindMeta.label + (questTitle ? ' \u00ab ' + questTitle + ' \u00bb' : '');
    chip.title = 'Intervention J' + s.arrivalDay + ' \u00b7 palier ' + tierMeta.label;
    return chip;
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
    this.renderPhoneQuests(items);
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
