import { CONFIG, SPECIALIST_KIND_META, SPECIALIST_TIER_META } from '../core/GameConfig';
import { clockText, COUNCIL_KIND_META, PHASE_META, TIER_NAMES, trustPill } from './ux';
import { deltaSpan, tagSpan } from './domHelpers';
import type {
  AdminCharacterRow,
  AdminCouncilProposalRow,
  AdminGauge,
  AdminQuestRow,
  AdminQueueItem,
  AdminViewModel
} from '../core/AdminStats';
import type { AdminPlanningEntryRow, AdminPlanningSection } from '../core/AdminPlanning';
import type { AdminTab, UICallbacks } from './viewModels';

const STATUS_LABEL: Record<string, string> = {
  present: '🏠 présent',
  work: '💼 au travail',
  vacation: '🏖️ en vacances',
  vacant: '🚪 vacant'
};

const SCHEDULE_LABEL: Record<string, string> = {
  day: 'travaille le jour',
  night: 'travaille la nuit',
  home: 'à la maison'
};

const WEALTH_LABEL: Record<string, string> = {
  poor: 'pauvre',
  mid: 'aisé',
  rich: 'riche'
};

const TONE_LABEL: Record<string, string> = {
  normal: 'normal',
  comique: 'comique',
  absurde: 'absurde'
};

/**
 * Panneau admin (ouvert depuis le menu titre ou le menu pause) : affiche le modèle
 * `AdminViewModel` (core/AdminStats) en 5 onglets — jauges, quêtes, conseil, personnages, autres.
 * Aucune règle métier ici : que du rendu DOM.
 */
export class AdminView {
  private cb!: Pick<UICallbacks, 'onAdminClose'>;
  private tab: AdminTab = 'gauges';
  private vm: AdminViewModel | null = null;

  constructor(private el: Record<string, HTMLElement>) {}

  init(cb: Pick<UICallbacks, 'onAdminClose'>): void {
    this.cb = cb;
    (this.el['btn-admin-close'] as HTMLButtonElement).onclick = () => this.cb.onAdminClose();
    this.el['admin-backdrop'].onclick = () => this.cb.onAdminClose();
    for (const b of Array.from(this.el['admin-tabs'].querySelectorAll('.atab'))) {
      (b as HTMLButtonElement).onclick = () => this.switchTab((b as HTMLElement).dataset.tab as AdminTab);
    }
  }

  show(vm: AdminViewModel): void {
    this.vm = vm;
    const phaseTxt = vm.meta.phase ? PHASE_META[vm.meta.phase].icon + ' ' + PHASE_META[vm.meta.phase].label + ' · 🕐 ' + clockText(vm.meta.dayProgress) + ' · ' + Math.round(vm.meta.dayProgress * 100) + ' %' : '';
    this.el['adm-meta'].textContent =
      '🏢 ' + vm.meta.buildingName + ' · J' + vm.meta.day + ' · 🏆 ' + vm.meta.best + ' j' +
      (vm.meta.speed > 1 ? ' · ×' + vm.meta.speed : '') + (vm.meta.paused ? ' · ⏸' : '') +
      (phaseTxt ? ' · ' + phaseTxt : '') + (vm.meta.gameOver ? ' · ⚰' : '');
    this.renderGauges();
    this.renderQuests();
    this.renderCouncil();
    this.renderCharacters();
    this.renderMisc();
    this.renderPlanning();
    this.el['admin-backdrop'].classList.remove('hidden');
    this.el['admin'].classList.remove('hidden');
    this.switchTab('gauges');
  }

  hide(): void {
    this.el['admin'].classList.add('hidden');
    this.el['admin-backdrop'].classList.add('hidden');
  }

  isOpen(): boolean {
    return !this.el['admin'].classList.contains('hidden');
  }

  switchTab(tab: AdminTab): void {
    this.tab = tab;
    for (const pane of ['adm-gauges', 'adm-quests', 'adm-council', 'adm-characters', 'adm-misc']) this.el[pane].classList.add('hidden');
    for (const pane of ['adm-gauges', 'adm-quests', 'adm-council', 'adm-misc', 'adm-planning']) this.el[pane].classList.add('hidden');
    for (const b of Array.from(this.el['admin-tabs'].querySelectorAll('.atab'))) {
      const on = (b as HTMLElement).dataset.tab === tab;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', String(on));
    }
    this.el['adm-' + tab].classList.remove('hidden');
  }

  private section(title: string): HTMLElement {
    const h = document.createElement('div');
    h.className = 'adm-section';
    h.textContent = title;
    return h;
  }

  private renderGauges(): void {
    const vm = this.vm;
    if (!vm) return;
    const pane = this.el['adm-gauges'];
    pane.innerHTML = '';
    for (const g of vm.gauges) pane.appendChild(this.gaugeRow(g));
  }

  private gaugeRow(g: AdminGauge): HTMLElement {
    const row = document.createElement('div');
    row.className = 'adm-gauge' + (g.critical ? ' critical' : '');
    const icon = document.createElement('span');
    icon.className = 'adm-gauge-icon';
    icon.textContent = g.icon;
    const info = document.createElement('div');
    info.className = 'adm-gauge-info';
    const label = document.createElement('div');
    label.className = 'adm-gauge-label';
    label.textContent = g.label;
    info.appendChild(label);
    if (g.fill !== null) {
      const bar = document.createElement('div');
      bar.className = 'qb-bar';
      const fill = document.createElement('div');
      fill.className = 'qb-bar-fill' + (g.critical ? ' low' : '');
      fill.style.width = Math.max(0, Math.min(100, g.fill)) + '%';
      bar.appendChild(fill);
      info.appendChild(bar);
    }
    const value = document.createElement('span');
    value.className = 'adm-gauge-value' + (g.critical ? ' critical' : '');
    value.textContent = g.id === 'tier' && g.tier !== undefined ? TIER_NAMES[g.tier] : g.value;
    row.append(icon, info, value);
    return row;
  }

  private renderQuests(): void {
    const vm = this.vm;
    if (!vm) return;
    const pane = this.el['adm-quests'];
    pane.innerHTML = '';
    const inQueue = vm.quests.filter((q) => q.inQueue).length + vm.poolQuests.filter((q) => q.inQueue).length;
    const mysteries = vm.quests.filter((q) => q.mystery).length + vm.poolQuests.filter((q) => q.mystery).length;
    const today = vm.quests.filter((q) => q.spawnedToday).length;
    pane.appendChild(this.section(
      'File d’attente (' + vm.queue.length + ') — catalogue principal (' + vm.quests.length + ') · quêtes du pool (' + vm.poolQuests.length + ')' +
      ' · en file : ' + inQueue + ' · mystères : ' + mysteries + ' · sorties aujourd’hui : ' + today +
      ' · arcs lancés : ' + vm.arcs.started.length + (vm.arcs.started.length ? ' (' + vm.arcs.started.join(', ') + ')' : '')
    ));
    if (!vm.queue.length) pane.appendChild(this.empty('File d’attente vide.'));
    vm.queue.forEach((item, i) => pane.appendChild(this.queueRow(item, i)));
    pane.appendChild(this.section('Catalogue des quêtes (' + vm.quests.length + ')'));
    for (const q of vm.quests) pane.appendChild(this.questRow(q));
    if (vm.poolQuests.length) {
      pane.appendChild(this.section('Quêtes du pool — résidents arrivants (' + vm.poolQuests.length + ')'));
      for (const q of vm.poolQuests) pane.appendChild(this.questRow(q));
    }
  }

  private queueRow(item: AdminQueueItem, index: number): HTMLElement {
    const row = document.createElement('div');
    row.className = 'adm-row adm-queue-row' + (item.mystery ? ' mystery' : '') + (item.urgent ? ' in-queue' : '');
    const title = document.createElement('div');
    title.className = 'adm-row-title';
    title.textContent = '#' + (index + 1) + ' ' + item.title + (item.mystery ? ' 🔍' : '');
    const sub = document.createElement('div');
    sub.className = 'adm-row-sub';
    sub.textContent = item.apartment + ' · ' + item.who + ' · criticité ' + Math.round(item.criticality * 100) + ' %';
    const bar = document.createElement('div');
    bar.className = 'qb-bar';
    const fill = document.createElement('div');
    fill.className = 'qb-bar-fill' + (item.urgent ? ' low' : '');
    fill.style.width = Math.max(4, Math.round((1 - item.criticality) * 100)) + '%';
    bar.appendChild(fill);
    const tags = document.createElement('div');
    tags.className = 'adm-tags';
    if (item.urgent) tags.appendChild(tagSpan('🚨 urgent'));
    if (item.postponed) tags.appendChild(tagSpan('📅 reportée à demain'));
    const sched = this.vm?.planning.days.flatMap((d) => d.slots).flatMap((s) => s.entries).find((e) => e.questId === item.id) ??
      this.vm?.planning.overdue.find((e) => e.questId === item.id);
    if (sched) tags.appendChild(tagSpan('📅 J' + sched.day + ' ' + sched.slotLabel + ' · ' + sched.hours + 'h'));
    row.append(title, sub, bar);
    if (tags.children.length) row.appendChild(tags);
    return row;
  }

  private questRow(q: AdminQuestRow): HTMLElement {
    const row = document.createElement('div');
    row.className = 'adm-row' + (q.mystery ? ' mystery' : '') + (q.inQueue ? ' in-queue' : '');
    const title = document.createElement('div');
    title.className = 'adm-row-title';
    title.textContent = q.title + (q.mystery ? ' 🔍' : '');
    const sub = document.createElement('div');
    sub.className = 'adm-row-sub';
    const bits = [q.apartment + ' · ' + q.resident, '⚡' + q.ap + (q.urgence ? ' · urgence ' + q.urgence : ''), 'quand : ' + q.when];
    if (q.chain) bits.push('arc ' + q.chain);
    if (q.involves) bits.push('implique ' + q.involves);
    if (q.maintenance) bits.push('entretien ' + q.maintenance);
    if (q.specialist) bits.push('spécialiste ' + q.specialist);
    if (q.caseId) bits.push('cas ' + q.caseId);
    sub.textContent = bits.join(' · ');
    const tags = document.createElement('div');
    tags.className = 'adm-tags';
    if (q.inQueue) tags.appendChild(tagSpan('📥 en file'));
    if (q.spawnedToday) tags.appendChild(tagSpan('📅 sortie aujourd’hui'));
    if (q.arcStarted) tags.appendChild(tagSpan('🔗 arc lancé'));
    row.append(title, sub);
    if (tags.children.length) row.appendChild(tags);
    return row;
  }

  private renderCouncil(): void {
    const vm = this.vm;
    if (!vm) return;
    const c = vm.council;
    const pane = this.el['adm-council'];
    pane.innerHTML = '';
    const summary = document.createElement('div');
    summary.className = 'adm-council-summary' + (c.meetingDue ? ' due' : '');
    const lines = [
      c.meetingDue ? '🏛️ Réunion du conseil EN ATTENTE (J' + c.day + ')' : 'Réunion tous les ' + c.interval + ' jours — prochaine : J' + c.nextMeetingDay,
      'Dernière réunion : J' + c.lastMeetingDay + ' · réunions tenues : ' + c.meetingsHeld,
      'Revenu de la copro : +' + c.dailyIncome + ' 💰/jour · facteur d’escalade : ×' + c.escalationFactor.toFixed(2),
      'Confiance moyenne : ' + c.avgTrust.toFixed(1) + ' · bonus de bloc : +' + c.blocBonus +
        ' · chance de vote : ' + Math.round(c.voteChance * 100) + ' %'
    ];
    for (const l of lines) {
      const d = document.createElement('div');
      d.textContent = l;
      summary.appendChild(d);
    }
    pane.appendChild(summary);
    if (c.exclusions.length) {
      const ex = document.createElement('div');
      ex.className = 'adm-council-summary due';
      for (const e of c.exclusions) {
        const d = document.createElement('div');
        d.textContent = '⚠️ ' + e.name + ' est détesté de tous (amitié ' + e.liked + ') : son exclusion passe au vote de la réunion.';
        ex.appendChild(d);
      }
      pane.appendChild(ex);
    }
    pane.appendChild(this.section('Propositions du conseil (' + c.proposals.length + ') — adoptées : ' + c.proposals.filter((p) => p.owned).length));
    for (const p of c.proposals) pane.appendChild(this.councilRow(p));
    pane.appendChild(this.section('Règles en vigueur (' + c.ownedRules.length + ')'));
    pane.appendChild(this.idChips(c.ownedRules));
    pane.appendChild(this.section('Améliorations réalisées (' + c.ownedImprovements.length + ')'));
    pane.appendChild(this.idChips(c.ownedImprovements));
  }

  private idChips(ids: string[]): HTMLElement {
    const box = document.createElement('div');
    box.className = 'adm-chips';
    if (!ids.length) {
      const e = document.createElement('div');
      e.className = 'adm-empty';
      e.textContent = '—';
      box.appendChild(e);
      return box;
    }
    for (const id of ids) {
      const chip = document.createElement('span');
      chip.className = 'adm-chip';
      chip.textContent = id;
      box.appendChild(chip);
    }
    return box;
  }

  private councilRow(p: AdminCouncilProposalRow): HTMLElement {
    const meta = COUNCIL_KIND_META[p.kind];
    const row = document.createElement('div');
    row.className = 'adm-row council ' + p.kind + (p.owned ? ' owned' : '');
    const head = document.createElement('div');
    head.className = 'adm-row-title';
    head.textContent = meta.icon + ' ' + p.title + (p.owned ? ' ✅' : '');
    const kind = document.createElement('span');
    kind.className = 'adm-kind';
    kind.textContent = p.owned ? 'adoptée' : meta.label;
    head.appendChild(kind);
    if (p.sponsorName) {
      const sp = document.createElement('span');
      sp.className = 'adm-kind sponsor';
      sp.textContent = 'portée par ' + p.sponsorName;
      head.appendChild(sp);
    }
    const desc = document.createElement('div');
    desc.className = 'adm-row-sub';
    desc.textContent = p.description;
    const effects = document.createElement('div');
    effects.className = 'adm-tags';
    if (p.cost > 0) effects.appendChild(deltaSpan(-p.cost, '💰', false));
    if (p.reputation !== 0) effects.appendChild(deltaSpan(p.reputation, '⭐', false));
    if (p.moneyPerDay > 0) effects.appendChild(deltaSpan(p.moneyPerDay, '💰/jour', false));
    if (p.calm) effects.appendChild(tagSpan('🧘 doléances moins vives'));
    if (p.trustAll > 0) effects.appendChild(tagSpan('🤝 +' + p.trustAll + ' confiance de tous'));
    row.append(head, desc, effects);
    return row;
  }

  /** Visualisateur de personnages : une fiche par personnage (résidents installés + pool). */
  private renderCharacters(): void {
    const vm = this.vm;
    if (!vm) return;
    const pane = this.el['adm-characters'];
    pane.innerHTML = '';
    const residents = vm.characters.filter((c) => c.livesInBuilding).length;
    const pool = vm.characters.length - residents;
    pane.appendChild(this.section(
      'Personnages (' + vm.characters.length + ') — ' + residents + ' habitent l’immeuble · ' + pool + ' hors de l’immeuble (pool)'
    ));
    if (!vm.characters.length) pane.appendChild(this.empty('Aucun personnage.'));
    for (const c of vm.characters) pane.appendChild(this.characterCard(c));
  }

  private characterCard(c: AdminCharacterRow): HTMLElement {
    const card = document.createElement('div');
    card.className = 'adm-row adm-char' + (c.livesInBuilding ? '' : ' pool');

    const head = document.createElement('div');
    head.className = 'adm-row-title adm-char-head';
    const dot = document.createElement('span');
    dot.className = 'adm-char-dot';
    dot.style.background = c.color;
    head.appendChild(dot);
    const name = document.createElement('span');
    name.textContent = c.name;
    head.appendChild(name);
    const live = document.createElement('span');
    live.className = 'adm-kind' + (c.livesInBuilding ? ' lives' : ' out');
    live.textContent = c.livesInBuilding ? '🏠 habite l’immeuble · ' + c.apartment : '📦 n’habite pas l’immeuble (pool)';
    head.appendChild(live);
    card.appendChild(head);

    const sub = document.createElement('div');
    sub.className = 'adm-row-sub';
    const bits: string[] = [];
    if (c.status) {
      bits.push(STATUS_LABEL[c.status] ?? c.status);
      if (c.daysLeft !== null) bits.push(c.daysLeft + ' j restant(s)');
    }
    if (c.age !== null) bits.push(c.age + ' ans');
    if (c.wealth) bits.push(WEALTH_LABEL[c.wealth] ?? c.wealth);
    if (c.schedule) bits.push(SCHEDULE_LABEL[c.schedule] ?? c.schedule);
    bits.push('ton ' + (TONE_LABEL[c.tone] ?? c.tone));
    if (c.livesInBuilding) {
      const pill = trustPill(c.trust);
      sub.textContent = bits.join(' · ');
      const tp = document.createElement('span');
      tp.className = 'trust-pill ' + pill.cls;
      tp.textContent = pill.stars + pill.label;
      sub.appendChild(tp);
    } else {
      sub.textContent = bits.join(' · ');
    }
    card.appendChild(sub);

    if (c.lore) {
      const lore = document.createElement('div');
      lore.className = 'adm-row-sub adm-lore';
      lore.textContent = c.lore;
      card.appendChild(lore);
    }

    if (c.livesInBuilding) {
      card.appendChild(this.miniGauge('😊 moral ' + c.morale + ' — ' + c.moraleLabel, c.morale, c.morale < 20));
      card.appendChild(this.miniGauge('🤝 aimé ' + c.liked + ' — ' + c.likedLabel + ' (baseline ' + c.baseline + ')', c.liked, c.liked <= 0));
    }

    const tags = document.createElement('div');
    tags.className = 'adm-tags';
    for (const a of c.affinities) tags.appendChild(tagSpan('affinité ' + a.name + ' : ' + (a.value > 0 ? '+' : '') + a.value));
    for (const al of c.alliances) tags.appendChild(tagSpan('🤝 ' + al.with + ' : ' + (al.value > 0 ? '+' : '') + al.value));
    for (const s of c.sponsored) tags.appendChild(tagSpan('📜 porte « ' + s.title + ' »'));
    for (const s of c.suspectIn) tags.appendChild(tagSpan('🔍 suspect dans ' + s));
    if (c.livesInBuilding && c.liked <= 0) tags.appendChild(tagSpan('⚠️ détesté : exclusion au prochain conseil'));
    if (tags.children.length) card.appendChild(tags);

    if (c.quests.length) {
      const qTitle = document.createElement('div');
      qTitle.className = 'adm-row-sub adm-char-quests-title';
      qTitle.textContent = 'Quêtes liées (' + c.quests.length + ')';
      card.appendChild(qTitle);
      const qBox = document.createElement('div');
      qBox.className = 'adm-char-quests';
      for (const q of c.quests) {
        const row = document.createElement('div');
        row.className = 'adm-row-sub adm-char-quest' + (q.mystery ? ' mystery' : '');
        row.textContent = (q.own ? '⭐ ' : 'implique ') + q.title + (q.mystery ? ' 🔍' : '') + ' · ' + q.when;
        const qTags = document.createElement('span');
        const marks: string[] = [];
        if (q.inQueue) marks.push('📥 en file');
        if (q.spawnedToday) marks.push('📅 sortie aujourd’hui');
        if (q.arcStarted) marks.push('🔗 arc lancé');
        if (marks.length) qTags.textContent = ' — ' + marks.join(' · ');
        row.appendChild(qTags);
        qBox.appendChild(row);
      }
      card.appendChild(qBox);
    }
    return card;
  }

  /** Onglet Planning : grille jours × créneaux (matin 4h / aprem 4h / soir 2h), retards, bonus décroissants. */
  private renderPlanning(): void {
    const vm = this.vm;
    if (!vm) return;
    const pane = this.el['adm-planning'];
    pane.innerHTML = '';
    const p = vm.planning;
    pane.appendChild(this.section(
      'Emploi du temps — ' + p.slots.map((s) => s.icon + ' ' + s.label + ' ' + s.startHour + 'h–' + (s.startHour + s.hours) + 'h (' + s.hours + 'h)').join(' · ') +
      ' · bonus ⭑ du meilleur choix après −' + CONFIG.repDecayPerDay + ' ⭑/jour de retard'
    ));
    if (p.overdue.length) {
      const warn = document.createElement('div');
      warn.className = 'adm-council-summary due';
      warn.textContent = '⏰ En retard (' + p.overdue.length + ') : ' + p.overdue.map((e) => this.entryText(e)).join(' ; ');
      pane.appendChild(warn);
    }
    const grid = document.createElement('div');
    grid.className = 'adm-grid';
    const head = document.createElement('div');
    head.className = 'adm-grid-row adm-grid-head';
    const corner = document.createElement('div');
    corner.className = 'adm-grid-corner';
    head.appendChild(corner);
    for (const d of p.days) {
      const c = document.createElement('div');
      c.className = 'adm-grid-day' + (d.isToday ? ' today' : '');
      c.textContent = 'J' + d.day + (d.isToday ? ' · aujourd’hui' : d.day === vm.meta.day + 1 ? ' · demain' : '');
      for (const s of d.specialists) {
        const chip = document.createElement('span');
        chip.className = 'adm-spec-chip';
        chip.textContent = SPECIALIST_TIER_META[s.tier ?? 'standard'].icon + ' ' + SPECIALIST_KIND_META[s.kind].icon;
        chip.title = 'Intervention J' + d.day + ' · ' + SPECIALIST_KIND_META[s.kind].label;
        c.appendChild(chip);
      }
      head.appendChild(c);
    }
    grid.appendChild(head);
    for (const slot of p.slots) {
      const row = document.createElement('div');
      row.className = 'adm-grid-row';
      row.dataset.slot = slot.id;
      const label = document.createElement('div');
      label.className = 'adm-grid-slot';
      label.textContent = slot.icon + ' ' + slot.label + ' ' + slot.startHour + 'h–' + (slot.startHour + slot.hours) + 'h';
      row.appendChild(label);
      for (const d of p.days) {
        const cellDef = d.slots.find((s) => s.id === slot.id);
        row.appendChild(this.planningCell(cellDef?.used ?? 0, cellDef?.capacity ?? slot.hours, cellDef?.entries ?? []));
      }
      grid.appendChild(row);
    }
    pane.appendChild(grid);
  }

  private planningCell(used: number, capacity: number, entries: AdminPlanningEntryRow[]): HTMLElement {
    const cell = document.createElement('div');
    cell.className = 'adm-grid-cell' + (used >= capacity ? ' full' : '');
    const hours = document.createElement('div');
    hours.className = 'adm-cell-hours';
    hours.textContent = used + '/' + capacity + 'h';
    cell.appendChild(hours);
    for (const e of entries) {
      const chip = document.createElement('div');
      chip.className = 'adm-grid-chip' + (e.overdue ? ' overdue' : '');
      chip.textContent = this.entryText(e);
      cell.appendChild(chip);
    }
    return cell;
  }

  private entryText(e: AdminPlanningEntryRow): string {
    return (
      e.title + ' · ' + e.who + ' · ' + e.hours + 'h · J' + e.day + ' ' + e.slotLabel +
      (e.overdue ? ' · EN RETARD ' + e.daysDelayed + ' j' : '') +
      (e.repAfterDelay !== null ? ' · ⭑ ' + e.repAfterDelay : '')
    );
  }

  private renderMisc(): void {
    const vm = this.vm;
    if (!vm) return;
    const m = vm.misc;
    const pane = this.el['adm-misc'];
    pane.innerHTML = '';

    pane.appendChild(this.section('Appartements (' + m.apartments.length + ')'));
    for (const a of m.apartments) {
      const row = document.createElement('div');
      row.className = 'adm-row apt ' + a.status;
      const title = document.createElement('div');
      title.className = 'adm-row-title';
      title.textContent = a.label + ' · ' + a.resident;
      const sub = document.createElement('div');
      sub.className = 'adm-row-sub';
      sub.textContent = STATUS_LABEL[a.status] ?? a.status;
      if (a.daysLeft !== null) sub.textContent += ' · ' + a.daysLeft + ' j restant(s)';
      row.append(title, sub);
      pane.appendChild(row);
    }

    pane.appendChild(this.section('Résidents (' + m.residents.length + ')'));
    for (const r of m.residents) {
      const row = document.createElement('div');
      row.className = 'adm-row';
      const title = document.createElement('div');
      title.className = 'adm-row-title';
      title.textContent = r.apartment + ' · ' + r.name;
      const sub = document.createElement('div');
      sub.className = 'adm-row-sub';
      sub.textContent = STATUS_LABEL[r.status] ?? r.status;
      const pill = trustPill(r.trust);
      const tp = document.createElement('span');
      tp.className = 'trust-pill ' + pill.cls;
      tp.textContent = pill.stars + pill.label;
      sub.appendChild(tp);
      row.append(title, sub, this.miniGauge('😊 moral ' + r.morale + ' — ' + r.moraleLabel, r.morale, r.morale < 20));
      row.appendChild(this.miniGauge('🫶 aimé ' + r.liked + ' — ' + r.likedLabel + ' (baseline ' + r.baseline + ')', r.liked, r.liked <= 0));
      pane.appendChild(row);
    }

    if (m.poolResidents.length) {
      pane.appendChild(this.section('Pool de résidents (' + m.poolResidents.length + ') — candidats à l’emménagement'));
      for (const p of m.poolResidents) {
        const row = document.createElement('div');
        row.className = 'adm-row';
        const title = document.createElement('div');
        title.className = 'adm-row-sub';
        title.textContent = (p.installed ? '🏠 installé ' + p.apartment + ' · ' : '📦 ') + p.name;
        row.appendChild(title);
        pane.appendChild(row);
      }
    }

    pane.appendChild(this.section('Parties communes (' + m.areas.length + ')'));
    for (const a of m.areas) {
      const row = document.createElement('div');
      row.className = 'adm-row';
      const title = document.createElement('div');
      title.className = 'adm-row-title';
      title.textContent = a.name + ' (' + Math.round(a.condition) + ')' + (a.needsInspection ? ' ⚠️' : '');
      const bar = document.createElement('div');
      bar.className = 'qb-bar';
      const fill = document.createElement('div');
      fill.className = 'qb-bar-fill' + (a.needsInspection ? ' low' : '');
      fill.style.width = Math.max(4, a.condition) + '%';
      bar.appendChild(fill);
      row.append(title, bar);
      pane.appendChild(row);
    }

    pane.appendChild(this.section('Entretien du jour : ' + m.maintenanceDone + '/' + m.maintenanceMax + ' tâches traitées'));

    pane.appendChild(this.section('Spécialistes prévus (' + m.specialists.length + ')'));
    if (!m.specialists.length) pane.appendChild(this.empty('Aucune intervention prévue.'));
    for (const s of m.specialists) {
      const row = document.createElement('div');
      row.className = 'adm-row';
      const title = document.createElement('div');
      title.className = 'adm-row-title';
      const km = SPECIALIST_KIND_META[s.kind];
      const tm = SPECIALIST_TIER_META[s.tier];
      title.textContent = 'J' + s.arrivalDay + ' · ' + tm.icon + ' ' + km.icon + ' ' + km.label + (s.questId ? ' · quête ' + s.questId : '');
      row.appendChild(title);
      pane.appendChild(row);
    }

    pane.appendChild(this.section('Contrat de la semaine'));
    const cRow = document.createElement('div');
    cRow.className = 'adm-row';
    const cTitle = document.createElement('div');
    cTitle.className = 'adm-row-title';
    if (m.contract.active) {
      const c = m.contract.active;
      cTitle.textContent = '▶ Contrat actif : ' + c.title + ' (' + c.progress + '/' + c.target.value + ' ' + c.target.type + ')';
      const bar = document.createElement('div');
      bar.className = 'qb-bar';
      const fill = document.createElement('div');
      fill.className = 'qb-bar-fill';
      fill.style.width = Math.min(100, Math.round((c.progress / c.target.value) * 100)) + '%';
      bar.appendChild(fill);
      const cSub = document.createElement('div');
      cSub.className = 'adm-row-sub';
      cSub.textContent = 'Récompense : +' + c.rewardMoney + ' 💰, +' + c.rewardReputation + ' ⭐';
      cRow.append(cTitle, bar, cSub);
    } else {
      cTitle.textContent = 'Aucun contrat actif';
      const cSub = document.createElement('div');
      cSub.className = 'adm-row-sub';
      cSub.textContent = 'Propositions : ' + (m.contract.offered.length ? m.contract.offered.join(', ') : 'aucune');
      cRow.append(cTitle, cSub);
    }
    pane.appendChild(cRow);

    pane.appendChild(this.section('Compétences (' + m.skills.length + ')' + (m.freeSkillUsedToday ? ' — utilisation gratuite utilisée aujourd’hui' : '')));
    for (const s of m.skills) {
      const row = document.createElement('div');
      row.className = 'adm-row';
      const title = document.createElement('div');
      title.className = 'adm-row-title';
      title.textContent = s.icon + ' ' + s.name + ' — niv. ' + s.level + (s.nextXp ? ' (' + s.xp + '/' + s.nextXp + ' XP → ' + s.nextLabel + ')' : ' (max)');
      row.appendChild(title);
      pane.appendChild(row);
    }

    pane.appendChild(this.section('Cas d’enquête (' + m.cases.length + ')'));
    for (const c of m.cases) {
      const row = document.createElement('div');
      row.className = 'adm-row';
      const title = document.createElement('div');
      title.className = 'adm-row-title';
      title.textContent = '🔍 ' + c.id + ' (quête ' + c.questId + ')';
      const sub = document.createElement('div');
      sub.className = 'adm-row-sub';
      sub.textContent = c.clueCount + ' indices · ' + c.suspects + ' suspects · récompense ' + c.money + ' 💰 / ' + c.reputation + ' ⭐';
      row.append(title, sub);
      pane.appendChild(row);
    }

    pane.appendChild(this.section('Indices (' + m.clues.length + ')'));
    if (!m.clues.length) pane.appendChild(this.empty('Aucun indice.'));
    for (const c of m.clues) {
      const row = document.createElement('div');
      row.className = 'adm-row';
      const title = document.createElement('div');
      title.className = 'adm-row-sub';
      title.textContent = '🕎 ' + c;
      row.appendChild(title);
      pane.appendChild(row);
    }

    pane.appendChild(this.section('Alliances (' + m.alliances.length + ')'));
    if (!m.alliances.length) pane.appendChild(this.empty('Aucune alliance nouée.'));
    for (const a of m.alliances) {
      const row = document.createElement('div');
      row.className = 'adm-row';
      const title = document.createElement('div');
      title.className = 'adm-row-sub';
      title.textContent = '🤝 ' + a.pair + ' : ' + (a.value > 0 ? '+' : '') + a.value;
      row.appendChild(title);
      pane.appendChild(row);
    }

    pane.appendChild(this.section('Crédit bancaire'));
    const loanRow = document.createElement('div');
    loanRow.className = 'adm-row';
    const loanTitle = document.createElement('div');
    loanTitle.className = 'adm-row-sub';
    loanTitle.textContent = m.loan ? '💳 En cours : ' + m.loan.remaining + ' 💰 restants (' + m.loan.perDay + '/jour)' : '💳 Aucun crédit en cours';
    loanRow.appendChild(loanTitle);
    pane.appendChild(loanRow);

    pane.appendChild(this.section('Tâches d’entretien (' + m.maintenance.length + ')'));
    for (const t of m.maintenance) {
      const row = document.createElement('div');
      row.className = 'adm-row';
      const title = document.createElement('div');
      title.className = 'adm-row-title';
      title.textContent = t.icon + ' ' + t.name + ' (' + t.areaId + ')';
      const sub = document.createElement('div');
      sub.className = 'adm-row-sub';
      sub.textContent = '⚡' + t.ap + ' · ' + t.money + ' 💰 · restaure +' + t.restore + ' · zone ' + t.areaId;
      row.append(title, sub);
      pane.appendChild(row);
    }
  }

  private miniGauge(text: string, value: number, critical: boolean): HTMLElement {
    const wrap = document.createElement('div');
    wrap.className = 'adm-mini';
    const label = document.createElement('span');
    label.className = 'adm-mini-label' + (critical ? ' critical' : '');
    label.textContent = text;
    const bar = document.createElement('div');
    bar.className = 'qb-bar';
    const fill = document.createElement('div');
    fill.className = 'qb-bar-fill' + (critical ? ' low' : '');
    fill.style.width = Math.max(0, Math.min(100, value)) + '%';
    bar.appendChild(fill);
    wrap.append(label, bar);
    return wrap;
  }

  private empty(text: string): HTMLElement {
    const e = document.createElement('div');
    e.className = 'adm-empty';
    e.textContent = text;
    return e;
  }
}
