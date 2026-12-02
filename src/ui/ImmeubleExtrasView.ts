import type { UICallbacks } from './viewModels';
import type { CandidateOfferView, LodgeUpgradeView } from './viewModels';

/** Chantier 07/08 — renderers des sections Immeuble (extraits de LodgeView, limite 700 lignes). */

export function renderCandidateOffers(
  el: Record<string, HTMLElement>,
  getCb: () => UICallbacks,
  offers: CandidateOfferView[]
): void {
  const box = el['im-candidates'];
  if (!box) return;
  box.innerHTML = '';
  for (const offer of offers) {
    const card = document.createElement('div');
    card.className = 'casting-card';
    const head = document.createElement('div');
    head.className = 'casting-head';
    head.textContent = 'Dossier d\u2019emménagement · Appartement ' + offer.aptLabel + ' — choix avant J' + offer.deadlineDay;
    card.appendChild(head);
    const row = document.createElement('div');
    row.className = 'casting-row';
    for (const c of offer.cards) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'casting-candidate';
      const notes = c.synergyNotes.length ? c.synergyNotes.join(' · ') : 'Aucune synergie connue';
      btn.innerHTML =
        '<b>' + c.name + '</b> — ' + c.rentPerDay + ' F/j' +
        (c.sponsor ? '<span class="casting-sponsor">Recommandé par ' + c.sponsor + ' (allié dès J1)</span>' : '') +
        '<span class="casting-sub">' + (c.occupation ? c.occupation + ' · ' : '') + c.scheduleLabel + '</span>' +
        '<span class="casting-notes">' + notes + '</span>' +
        '<span class="casting-accept">Accepter ce dossier</span>';
      btn.onclick = () => getCb().onInstallCandidate?.(offer.aptIndex, c.residentId);
      row.appendChild(btn);
    }
    card.appendChild(row);
    box.appendChild(card);
  }
}

export function renderLodgeUpgrades(
  el: Record<string, HTMLElement>,
  getCb: () => UICallbacks,
  upgrades: LodgeUpgradeView[]
): void {
  const box = el['im-lodge-upgrades'];
  if (!box) return;
  box.innerHTML = '';
  const head = document.createElement('div');
  head.className = 'lodge-upgrades-head';
  head.textContent = 'Équipement de la loge';
  box.appendChild(head);
  const grid = document.createElement('div');
  grid.className = 'lodge-upgrades-grid';
  for (const u of upgrades) {
    const card = document.createElement(u.owned ? 'div' : 'button');
    card.className = 'lodge-upgrade' + (u.owned ? ' owned' : u.affordable ? ' buyable' : ' locked');
    if (!u.owned) (card as HTMLButtonElement).type = 'button';
    card.innerHTML =
      '<b>' + u.name + '</b>' +
      '<span class="lodge-upgrade-effect">' + u.effect + '</span>' +
      (u.owned
        ? '<span class="lodge-upgrade-state ok">Installé ✔</span>'
        : '<span class="lodge-upgrade-state">' + u.cost + ' F · Niv. ' + u.minLevel + (u.affordable ? ' · Acheter' : ' · indisponible') + '</span>');
    card.title = u.effect;
    if (!u.owned && u.affordable) card.onclick = () => getCb().onBuyLodgeUpgrade?.(u.id);
    grid.appendChild(card);
  }
  box.appendChild(grid);
}
