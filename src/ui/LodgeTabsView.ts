import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { BalanceRules } from '../core/BalanceRules';
import { CONFIG, SPECIALIST_KIND_META, SPECIALIST_TIER_META } from '../core/GameConfig';
import { decoIcon, specialistKindIcon } from './icons';
import type { AreaView, AptView, ContractView, ImmeubleView, LodgeItem } from './viewModels';
import type { CouncilProposalData, CouncilView, SpecialistKind } from '../core/types';

/** Chantier 11 — sous-renderers des onglets de la loge (extraits de LodgeView, limite 700 lignes). */

/** Agenda — pastille \u00ab Journ\u00e9e parfaite \u00bb (2 t\u00e2ches, 0 refus). */
export function renderPerfectDay(el: HTMLElement): void {
  const gm = GameManager.instance;
  const resolved = gm.resolvedToday;
  const missed = gm.refusedToday > 0 || gm.escalatedToday > 0;
  el.className = 'ag-perfect' + (missed ? ' missed' : resolved >= 2 ? ' ok' : '');
  el.textContent = missed
    ? 'Journ\u00e9e parfaite : manqu\u00e9e aujourd\u2019hui (' + (gm.refusedToday + gm.escalatedToday) + ' refus/escalade)'
    : 'Journ\u00e9e parfaite : ' + resolved + '/2 t\u00e2ches \u00b7 ' + gm.refusedToday + ' refus (+5 F, +2 r\u00e9p.)';
}

/** Agenda — pilule de statut du jour (X planifi\u00e9es / N retard) \u00e0 la place du \u00ab J1 \u00bb redondant. */
export function renderDayStatus(el: HTMLElement, day: number): string {
  const gm = GameManager.instance;
  const planned = gm.schedule.filter((e) => e.day === day).length;
  const late = gm.schedule.filter((e) => e.day < day).length;
  const txt = late > 0 ? late + (late > 1 ? ' retards' : ' retard') : planned + (planned > 1 ? ' planifi\u00e9es' : ' planifi\u00e9e');
  el.textContent = txt;
  el.classList.toggle('late', late > 0);
  return txt;
}

/** Agenda — contrat compact\u00e9 en banni\u00e8re 1 ligne (bande dor\u00e9e cliquable si offres). */
export function renderContractBanner(el: HTMLElement, vm: ContractView, onChoose: (id: string) => void): void {
  el.innerHTML = '';
  if (vm.active) {
    const c = vm.active;
    const banner = document.createElement('div');
    banner.className = 'contract-banner active';
    const deadline = GameRules.nextCouncilDay(GameManager.instance.day);
    const line = document.createElement('div');
    line.className = 'contract-line';
    line.textContent = 'Contrat : ' + c.def.title + ' \u2014 ' + c.progress + '/' + c.def.target.value + ' qu\u00eates \u00b7 Fin J' + deadline + ' \u00b7 +' + c.def.rewardMoney + ' F';
    const bar = document.createElement('div');
    bar.className = 'qb-bar';
    const fill = document.createElement('div');
    fill.className = 'qb-bar-fill';
    fill.style.width = Math.min(100, Math.round((c.progress / c.def.target.value) * 100)) + '%';
    bar.appendChild(fill);
    const prog = document.createElement('div');
    prog.className = 'contract-progress';
    prog.textContent = 'Progression : ' + c.progress + ' / ' + c.def.target.value + ' \u00b7 Fin : J' + deadline;
    banner.append(line, bar, prog);
    el.appendChild(banner);
    return;
  }
  if (vm.offered.length) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'contract-banner offer';
    btn.innerHTML = decoIcon('agenda', 'ico-sm') + ' Choisir un contrat (' + vm.offered.length + ' offre' + (vm.offered.length > 1 ? 's' : '') + ')';
    btn.onclick = () => {
      if (el.querySelector('.contract-card.offer')) {
        el.querySelectorAll('.contract-card.offer').forEach((c) => c.remove());
        return;
      }
      for (const c of vm.offered) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'contract-card offer';
        card.innerHTML =
          '<div class="contract-head"><div class="contract-title">' + c.title + '</div><span class="contract-pick">Choisir</span></div>' +
          '<div class="contract-desc">' + c.description + ' \u2014 +' + c.rewardMoney + ' F, +' + c.rewardReputation + ' r\u00e9p. si r\u00e9ussi</div>';
        card.onclick = () => onChoose(c.id);
        el.appendChild(card);
      }
    };
    el.appendChild(btn);
    return;
  }
  const empty = document.createElement('div');
  empty.className = 'contract-banner none';
  empty.textContent = 'Aucun contrat propos\u00e9 cette semaine.';
  el.appendChild(empty);
}

/** Immeuble — checklist 3 lignes cochables pour le passage au niveau suivant. */
export function renderLevelChecklist(el: HTMLElement, vm: ImmeubleView): void {
  el.innerHTML = '';
  const n = vm.nextLevel;
  if (!n) {
    el.textContent = 'Niveau max atteint (' + vm.levelName + ').';
    return;
  }
  const cleanTarget = GameRules.maxCleanForLevel(n.level) * CONFIG.insalubrityWarnRatio;
  const rows = [
    { label: 'R\u00e9putation : ' + n.haveReputation + ' / ' + n.reputation, done: n.haveReputation >= n.reputation },
    { label: 'Am\u00e9liorations vot\u00e9es : ' + n.haveImprovements + ' / ' + n.improvements, done: n.haveImprovements >= n.improvements },
    { label: 'Propret\u00e9 immeuble : ' + vm.clean + ' / ' + Math.round(cleanTarget), done: vm.clean >= cleanTarget }
  ];
  for (const r of rows) {
    const row = document.createElement('div');
    row.className = 'im-check' + (r.done ? ' done' : '');
    row.textContent = (r.done ? '\u2713 ' : '\u25cb ') + r.label;
    el.appendChild(row);
  }
}

/** Immeuble — mini-tableau de bord des 4 zones communes. */
export function renderZones(el: HTMLElement, areas: AreaView[]): void {
  el.innerHTML = '';
  for (const a of areas) {
    const z = document.createElement('div');
    z.className = 'im-zone ' + (a.condition >= 70 ? 'ok' : a.condition >= 40 ? 'warn' : 'low');
    const bar = document.createElement('div');
    bar.className = 'im-zone-bar';
    const fill = document.createElement('div');
    fill.className = 'im-zone-fill';
    fill.style.width = Math.max(3, Math.min(100, a.condition)) + '%';
    bar.appendChild(fill);
    const lbl = document.createElement('span');
    lbl.className = 'im-zone-label';
    lbl.textContent = a.name + ' ' + Math.round(a.condition);
    z.append(bar, lbl);
    el.appendChild(z);
  }
}

/** Immeuble — rep\u00e8res compacts d'une ligne appartement : loyer, cl\u00e9s, alerte morale/aim\u00e9. */
export function aptRepairs(a: AptView): HTMLElement | null {
  if (a.status === 'locked' || a.status === 'vacant') return null;
  const wrap = document.createElement('span');
  wrap.className = 'im-apt-marks';
  if (a.rentPerDay !== undefined) {
    const rent = document.createElement('span');
    rent.className = 'im-stat im-apt-rent' + (a.rentPerDay === 0 ? ' unpaid' : ' pos');
    rent.textContent = a.rentPerDay > 0 ? '+' + a.rentPerDay + ' F/j' : 'Impay\u00e9 !';
    wrap.appendChild(rent);
  }
  if (a.trust >= 2) {
    const key = document.createElement('span');
    key.className = 'im-stat';
    key.textContent = '\ud83d\udd11';
    wrap.appendChild(key);
  }
  if (a.morale < 25 || a.liked < 20) {
    const alert = document.createElement('span');
    alert.className = 'im-apt-alert';
    alert.textContent = a.morale < 25 ? 'Moral bas' : 'Aim\u00e9 bas';
    wrap.appendChild(alert);
  }
  return wrap;
}

/** Standard — puce lien \u00ab X intervention(s) pr\u00e9vue(s) \u2192 voir Agenda \u00bb. */
export function renderSpecLink(el: HTMLElement, onGoAgenda: () => void): void {
  const gm = GameManager.instance;
  const count = gm.specialists.length;
  el.innerHTML = '';
  if (count === 0) {
    el.textContent = 'Aucune intervention pr\u00e9vue.';
    return;
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'ph-spec-link';
  btn.textContent = count + ' intervention' + (count > 1 ? 's' : '') + ' pr\u00e9vue' + (count > 1 ? 's' : '') + ' \u2192 voir Agenda';
  btn.onclick = onGoAgenda;
  el.appendChild(btn);
}

/** Standard — libell\u00e9 dynamique d'un bouton sp\u00e9cialiste (co\u00fbt + d\u00e9lai du palier actif). */
export function specButtonLabel(kind: SpecialistKind, tier: keyof typeof SPECIALIST_TIER_META, alreadyPlanned: boolean, hasQuest: boolean, _items: LodgeItem[] = []): string {
  const meta = SPECIALIST_KIND_META[kind];
  const cost = kind === 'nettoyage' ? CONFIG.cleaningCompanyCost : (CONFIG.specialistTiers[tier] as { cost: number }).cost;
  const delay = kind === 'nettoyage' ? 'J+1' : tier === 'urgence' ? 'aujourd\u2019hui' : tier === 'eco' ? 'J+3' : 'J+2';
  const base = specialistKindIcon(kind) + ' ' + meta.label + ' \u00b7 ' + cost + ' F \u00b7 ' + delay;
  if (alreadyPlanned) return base + ' (d\u00e9j\u00e0 pr\u00e9vu)';
  if (!hasQuest) return base + ' \u2014 Aucune panne';
  return base;
}

/** Conseil — barre de chances d'adoption + d\u00e9tail compact par facteur. */
export function renderCouncilOdds(el: HTMLElement, vm: CouncilView): void {
  const odds = vm.odds;
  el.classList.toggle('hidden', !vm.meetingActive || !odds);
  if (!vm.meetingActive || !odds) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'cs-odds-head';
  head.textContent = 'Chances d\u2019adoption : ' + odds.total + ' %';
  const bar = document.createElement('div');
  bar.className = 'cs-odds-bar';
  const fill = document.createElement('div');
  fill.className = 'cs-odds-fill';
  fill.style.width = Math.max(3, odds.total) + '%';
  bar.appendChild(fill);
  const detail = document.createElement('div');
  detail.className = 'cs-odds-detail';
  detail.textContent = 'R\u00e9p. +' + odds.rep + ' % \u00b7 Confiance +' + odds.trust + ' % \u00b7 Bloc +' + odds.bloc + ' %';
  el.append(head, bar, detail);
}

/** Conseil — bordure dor\u00e9e distincte sur les propositions d'am\u00e9lioration. */

/** Chantier 17 — rangée des portraits des résidents présents avec leur vote prévu. */
export function renderCouncilVotes(el: HTMLElement, vm: CouncilView): void {
  const stances = vm.stances ?? [];
  el.querySelectorAll('.cs-votes').forEach((n) => n.remove());
  if (!vm.meetingActive || !stances.length) return;
  const row = document.createElement('div');
  row.className = 'cs-votes';
  const head = document.createElement('div');
  head.className = 'cs-votes-head';
  head.textContent = 'Salle : ' + stances.length + ' voisins';
  row.appendChild(head);
  const chips = document.createElement('div');
  chips.className = 'cs-votes-row';
  const icon = { pour: '\u2713', contre: '\u2715', indecis: '?' } as const;
  for (const st of stances) {
    const chip = document.createElement('span');
    chip.className = 'cs-vote ' + st.stance;
    chip.title = st.name;
    chip.textContent = (st.name.split(' ')[0] ?? st.name) + ' ' + icon[st.stance];
    chips.appendChild(chip);
  }
  row.appendChild(chips);
  el.appendChild(row);
}

export function councilRowClass(p: CouncilProposalData): string {
  return 'cs-row ' + p.kind + (p.kind === 'improvement' ? ' cs-row-improvement' : '');
}

/** Indices — ligne sobre quand aucun myst\u00e8re n'est en attente (+ cooldown \u00e9ventuel). */
export function renderNoMystery(el: HTMLElement, pending: number, cooldownDays: number): void {
  el.classList.toggle('hidden', pending > 0);
  el.textContent = pending > 0 ? '' : 'Aucun myst\u00e8re en attente' + (cooldownDays > 0 ? ' \u2014 prochain possible d\u00e8s J+' + cooldownDays : '');
}

/** Jauge de r\u00e9f\u00e9rence : seuil de propret\u00e9 requis au prochain niveau (r\u00e9utilise BalanceRules). */
export function perfectDayReached(): boolean {
  const gm = GameManager.instance;
  return BalanceRules.perfectDayBonus(gm.resolvedToday, gm.refusedToday, gm.escalatedToday) !== null;
}
