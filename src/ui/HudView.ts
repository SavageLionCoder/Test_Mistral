/** Chantier 10 — indicateurs HUD purs : flux net Argent, seuil Réputation, mini-compteur lobby. */
export function refreshMoneyTrend(gauge: HTMLElement, net: number): void {
  const trend = gauge.querySelector('.trend') as HTMLElement | null;
  if (!trend) return;
  if (net === 0) {
    trend.textContent = '';
    return;
  }
  trend.textContent = (net > 0 ? '+' : '') + net + '/j';
  trend.classList.toggle('pos', net > 0);
  trend.classList.toggle('neg', net < 0);
}

export function refreshRepTarget(gauge: HTMLElement, target: number | null): void {
  const marker = gauge.querySelector('.gauge-threshold') as HTMLElement | null;
  if (!marker) return;
  marker.classList.toggle('hidden', target === null);
  if (target !== null) marker.style.left = Math.max(0, Math.min(100, target)) + '%';
}

export function refreshLobbyQueue(el: HTMLElement, pending: number, planned: number): void {
  const empty = pending + planned === 0;
  el.classList.toggle('hidden', empty);
  if (!empty) el.textContent = 'En attente : ' + pending + ' \u00b7 Planifi\u00e9es : ' + planned;
}
