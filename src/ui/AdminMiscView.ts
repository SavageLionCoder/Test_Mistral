import { SPECIALIST_KIND_META, SPECIALIST_TIER_META } from '../core/GameConfig';
import { trustPill } from './ux';
import type { AdminViewModel } from '../core/AdminStats';

/** Statut d'affichage d'un appartement/résident. */
const STATUS_LABEL: Record<string, string> = {
  present: 'présent',
  work: 'au travail',
  vacation: 'en vacances',
  vacant: 'vacant'
};

/**
 * Onglet admin « Autres » : appartements, résidents, pool, parties communes, entretien,
 * spécialistes, contrat, compétences, cas d'enquête, indices, alliances, crédit
 * (sous-vue d'AdminView, que du rendu DOM).
 */
export class AdminMiscView {
  constructor(private el: Record<string, HTMLElement>) {}

  private section(title: string): HTMLElement {
    const h = document.createElement('div');
    h.className = 'adm-section';
    h.textContent = title;
    return h;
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

  render(vm: AdminViewModel): void {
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
}
