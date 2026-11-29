import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import type { Settings } from '../core/GameConfig';
import { loadSettings } from '../core/GameConfig';
import { SaveSystem } from '../core/SaveSystem';
import { getApkUpdate } from '../updater';
import type {
  BuildingTier,
  CaseData,
  CouncilProposalData,
  CouncilProposalKind,
  CouncilView,
  QuestChoice,
  QuestData
} from '../core/types';
import type { PendingQuest } from '../systems/QuestSystem';
import type { DayPhase } from '../core/TimeSystem';

export interface UICallbacks {
  onChoice: (p: PendingQuest, c: QuestChoice) => void;
  onInvestigate: (p: PendingQuest) => void;
  onDismissSheet: () => void;
  onSuspect: (idx: number) => void;
  onClue: (idx: number, text: string) => void;
  onSpeed: () => void;
  onMagnifier: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
  onResume: () => void;
  onPauseMenuOpen: () => void;
  onSettingsChanged: (s: Settings) => void;
  onAgenda: () => void;
  onPhone: () => void;
  onCouncil: () => void;
  onCouncilPropose: (id: string) => void;
  onLodgeClose: () => void;
  onLodgeOpen: (p: PendingQuest) => void;
}

const GAUGE_ICONS: Record<string, string> = { 'g-money': '💰', 'g-rep': '⭐' };
const TIER_NAMES: Record<BuildingTier, string> = {
  0: 'Crise',
  1: 'Niv. 1',
  2: 'Rénové',
  3: 'Prestige'
};

export interface LodgeItem {
  quest: PendingQuest;
  who: string;
  aptLabel: string;
  mystery: boolean;
  urgent: boolean;
}

export interface AgendaView {
  day: number;
  phase: DayPhase;
  progress: number;
}

const COUNCIL_KIND_META: Record<CouncilProposalKind, { icon: string; label: string }> = {
  improvement: { icon: '🔧', label: "Amélioration de l'immeuble" },
  rule: { icon: '📜', label: 'Règle de copro' }
};

const PHASE_ORDER: DayPhase[] = ['dawn', 'day', 'dusk', 'night'];
const PHASE_META: Record<DayPhase, { icon: string; label: string; duty: string }> = {
  dawn: { icon: '🌅', label: 'Aube', duty: 'Ouverture de la loge' },
  day: { icon: '☀️', label: 'Journée', duty: 'Accueil & doléances' },
  dusk: { icon: '🌇', label: 'Crépuscule', duty: 'Ronde du soir' },
  night: { icon: '🌙', label: 'Nuit', duty: 'Veille de nuit' }
};

export class UI {
  static instance: UI;

  private cb!: UICallbacks;
  private el = {} as Record<string, HTMLElement>;
  private toastTimer: number | undefined;
  private prev = { money: 50, reputation: 50 };
  private cluesRead = 0;
  private cluesTotal = 3;
  private settingsFromPause = false;
  private lodgeMode: 'agenda' | 'phone' | 'council' | null = null;
  private projVec = new THREE.Vector3();
  public onSheetOpened: (() => void) | null = null;

  constructor() {
    UI.instance = this;
  }

  build(root: HTMLElement): void {
    root.insertAdjacentHTML(
      'beforeend',
      `<div id="bubbles-layer"></div>
      <div id="float-layer"></div>
      <div id="flash"></div>
      <div id="hud">
        <div class="hud-gauges">
          <div class="gauge" id="g-money" aria-label="Argent"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
          <div class="gauge" id="g-rep" aria-label="Réputation"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
        </div>
        <div class="hud-meta">
          <div id="day-pill"><span id="day">🌙 J1</span><span id="tier-badge">Niv. 1</span></div>
          <div class="hud-actions">
            <button class="hbtn" id="btn-agenda" aria-label="Agenda" title="Agenda">📅</button>
            <button class="hbtn" id="btn-phone" aria-label="Téléphone" title="Téléphone">📞<span id="phone-badge" class="cta-badge hidden">0</span></button>
            <button class="hbtn" id="btn-council" aria-label="Conseil syndical" title="Conseil syndical">🏛<span id="council-badge" class="cta-badge hidden">!</span></button>
            <button class="hbtn" id="btn-pause" aria-label="Pause" title="Pause">⏸</button>
            <button class="hbtn" id="btn-speed" aria-label="Vitesse" title="Vitesse">×1</button>
          </div>
        </div>
        <div id="day-progress" aria-hidden="true"><div id="day-progress-fill"></div></div>
      </div>
      <div id="lobby">
        <div id="queue-wrap">
          <div id="empty-state" class="hidden">✨ Tout est calme aux Lilas…</div>
          <div id="queue"></div>
        </div>
        <div id="cta-bar">
          <button id="btn-magnifier" class="investigate-cta" aria-label="Enquêter">
            <span class="cta-icon">🔍</span>
            <span class="cta-text">ENQUÊTER</span>
            <span id="cta-badge" class="cta-badge hidden">0</span>
          </button>
        </div>
      </div>
      <div id="sheet-backdrop" class="hidden"></div>
      <div id="sheet" class="hidden">
        <div class="sheet-handle"></div>
        <button id="btn-sheet-close" class="sheet-close" aria-label="Fermer">✕</button>
        <div class="who">
          <div class="portrait" id="sh-portrait"><img id="sh-portrait-img" alt="" /></div>
          <div class="who-info">
            <div class="name" id="sh-name"></div>
            <div class="trust-pill" id="sh-trust"></div>
            <div class="lore" id="sh-lore"></div>
          </div>
        </div>
        <h2 id="sh-title"></h2>
        <p class="desc" id="sh-desc"></p>
        <div id="sh-choices"></div>
        <button id="btn-investigate" class="hidden">🔍 Lancer l'enquête</button>
      </div>
      <div id="lodge-backdrop" class="hidden"></div>
      <div id="agenda" class="lodge-sheet hidden">
        <div class="sheet-handle"></div>
        <button id="btn-agenda-close" class="sheet-close" aria-label="Fermer">✕</button>
        <div class="lodge-head">
          <h2>📅 Agenda</h2>
          <span class="lodge-pill" id="ag-day">🌙 J1</span>
        </div>
        <div class="ag-progress"><div class="ag-progress-fill" id="ag-progress-fill"></div></div>
        <div class="lodge-section">Rondes de la loge</div>
        <div id="ag-routines"></div>
        <div class="lodge-section" id="ag-items-title">Rendez-vous (0)</div>
        <div id="ag-items"></div>
        <div id="ag-empty" class="lodge-empty hidden">✨ Aucun rendez-vous en attente.</div>
      </div>
      <div id="phone" class="lodge-sheet hidden">
        <div class="sheet-handle"></div>
        <button id="btn-phone-close" class="sheet-close" aria-label="Fermer">✕</button>
        <div class="lodge-head">
          <h2>📞 Standard</h2>
          <span class="lodge-pill" id="ph-count">0 appel</span>
        </div>
        <div class="lodge-section">Appels en attente</div>
        <div id="ph-items"></div>
        <div id="ph-empty" class="lodge-empty hidden">🔇 Aucun appel pour l'instant.</div>
      </div>
      <div id="council" class="lodge-sheet hidden">
        <div class="sheet-handle"></div>
        <button id="btn-council-close" class="sheet-close" aria-label="Fermer">✕</button>
        <div class="lodge-head">
          <h2>🏛 Conseil syndical</h2>
          <span class="lodge-pill" id="cs-pill"></span>
        </div>
        <div class="cs-next" id="cs-next"></div>
        <div class="lodge-section hidden" id="cs-proposals-title">Ordre du jour</div>
        <div id="cs-proposals" class="hidden"></div>
        <div id="cs-proposals-empty" class="lodge-empty hidden">✨ Toutes les propositions ont déjà été adoptées.</div>
        <div id="cs-hint" class="lodge-empty">Hors réunion, retrouve ici les règles et améliorations votées par le conseil.</div>
        <div class="lodge-section" id="cs-rules-title">Règles de copro en vigueur (0)</div>
        <div id="cs-rules" class="cs-chips"></div>
        <div class="lodge-section" id="cs-improvements-title">Améliorations réalisées (0)</div>
        <div id="cs-improvements" class="cs-chips"></div>
      </div>
      <div id="investigation" class="hidden">
        <div class="inv-card">
          <div class="inv-head">
            <h1>🔍 ENQUÊTE</h1>
            <div id="inv-count">Indices : 0/3</div>
          </div>
          <p id="inv-briefing"></p>
          <div id="inv-clues"></div>
          <div id="inv-info">Inspectez les indices puis désignez un suspect.</div>
          <div id="inv-note">🔎 Inspectez au moins un indice pour débloquer les suspects.</div>
          <div id="inv-suspects"></div>
        </div>
      </div>
      <div id="gameover" class="hidden">
        <div class="over-card">
          <img id="over-logo" alt="Le Concierge" />
          <div id="over-medal"></div>
          <div id="over-text"></div>
          <div id="over-best"></div>
          <div class="row">
            <button id="btn-restart">Rejouer</button>
            <button id="btn-title">Titre</button>
          </div>
        </div>
      </div>
      <div id="pausemenu" class="hidden">
        <h2>Pause</h2>
        <button id="btn-resume">▶ Reprendre</button>
        <button id="btn-settings-pause">⚙ Réglages</button>
        <button id="btn-quit">Quitter vers le titre</button>
      </div>
      <div id="settings" class="hidden">
        <h2>Réglages</h2>
        <label class="set-row"><input type="checkbox" id="set-sfx" /> Sons</label>
        <label class="set-row"><input type="checkbox" id="set-haptics" /> Vibrations</label>
        <label class="set-row">Taille du texte
          <select id="set-textsize"><option value="S">S</option><option value="M">M</option><option value="L">L</option></select>
        </label>
        <label class="set-row"><input type="checkbox" id="set-motion" /> Réduire les animations</label>
        <div id="set-update" class="set-row hidden"></div>
        <button id="btn-settings-close">Fermer</button>
      </div>
      <div id="toast" class="hidden"></div>`
    );

    for (const id of [
      'bubbles-layer', 'float-layer', 'flash', 'hud', 'g-money', 'g-rep', 'day', 'tier-badge', 'day-progress-fill',
      'btn-pause', 'btn-speed', 'btn-magnifier', 'cta-badge', 'lobby', 'empty-state', 'queue',
      'sheet-backdrop', 'sheet', 'btn-sheet-close', 'sh-portrait', 'sh-portrait-img', 'sh-name', 'sh-trust',
      'sh-lore', 'sh-title', 'sh-desc', 'sh-choices', 'btn-investigate',
      'investigation', 'inv-briefing', 'inv-count', 'inv-clues', 'inv-info', 'inv-note', 'inv-suspects',
      'gameover', 'over-logo', 'over-medal', 'over-text', 'over-best', 'btn-restart', 'btn-title',
      'pausemenu', 'btn-resume', 'btn-settings-pause', 'btn-quit',
      'settings', 'set-sfx', 'set-haptics', 'set-textsize', 'set-motion', 'set-update', 'btn-settings-close',
      'btn-agenda', 'btn-phone', 'btn-council', 'phone-badge', 'council-badge', 'lodge-backdrop', 'agenda', 'btn-agenda-close',
      'ag-day', 'ag-progress-fill', 'ag-routines', 'ag-items', 'ag-items-title', 'ag-empty',
      'phone', 'btn-phone-close', 'ph-count', 'ph-items', 'ph-empty',
      'council', 'btn-council-close', 'cs-pill', 'cs-next', 'cs-hint', 'cs-proposals-title', 'cs-proposals',
      'cs-proposals-empty', 'cs-rules-title', 'cs-rules', 'cs-improvements-title', 'cs-improvements',
      'toast'
    ]) {
      this.el[id] = root.querySelector('#' + id) as HTMLElement;
    }
    this.el['over-logo'].setAttribute('src', ArtLoader.base() + 'sprites/logo.png');
    this.bindRipples(root);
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
    (this.el['btn-agenda'] as HTMLButtonElement).onclick = () => cb.onAgenda();
    (this.el['btn-phone'] as HTMLButtonElement).onclick = () => cb.onPhone();
    (this.el['btn-council'] as HTMLButtonElement).onclick = () => cb.onCouncil();
    (this.el['btn-agenda-close'] as HTMLButtonElement).onclick = () => cb.onLodgeClose();
    (this.el['btn-phone-close'] as HTMLButtonElement).onclick = () => cb.onLodgeClose();
    (this.el['btn-council-close'] as HTMLButtonElement).onclick = () => cb.onLodgeClose();
    this.el['lodge-backdrop'].onclick = () => cb.onLodgeClose();
    (this.el['btn-magnifier'] as HTMLButtonElement).onclick = () => cb.onMagnifier();
    (this.el['btn-sheet-close'] as HTMLButtonElement).onclick = () => cb.onDismissSheet();
    this.el['sheet-backdrop'].onclick = () => cb.onDismissSheet();
    (this.el['btn-restart'] as HTMLButtonElement).onclick = () => cb.onRestart();
    (this.el['btn-title'] as HTMLButtonElement).onclick = () => cb.onQuitToTitle();
    (this.el['btn-resume'] as HTMLButtonElement).onclick = () => cb.onResume();
    (this.el['btn-quit'] as HTMLButtonElement).onclick = () => cb.onQuitToTitle();
    (this.el['btn-settings-pause'] as HTMLButtonElement).onclick = () => this.showSettings(true);
    (this.el['btn-settings-close'] as HTMLButtonElement).onclick = () => this.hideSettings();
    this.initSettingsPanel();
  }

  private initSettingsPanel(): void {
    const s = loadSettings();
    (this.el['set-sfx'] as HTMLInputElement).checked = s.sfx;
    (this.el['set-haptics'] as HTMLInputElement).checked = s.haptics;
    (this.el['set-textsize'] as HTMLSelectElement).value = s.textSize;
    (this.el['set-motion'] as HTMLInputElement).checked = s.reducedMotion;
    const changed = () => {
      const ns: Settings = {
        sfx: (this.el['set-sfx'] as HTMLInputElement).checked,
        haptics: (this.el['set-haptics'] as HTMLInputElement).checked,
        textSize: (this.el['set-textsize'] as HTMLSelectElement).value as Settings['textSize'],
        reducedMotion: (this.el['set-motion'] as HTMLInputElement).checked
      };
      this.cb.onSettingsChanged(ns);
    };
    for (const id of ['set-sfx', 'set-haptics', 'set-textsize', 'set-motion']) {
      this.el[id].addEventListener('change', changed);
    }
  }

  refreshGauges(gm: GameManager): void {
    this.setGauge('g-money', gm.money, this.prev.money);
    this.setGauge('g-rep', gm.reputation, this.prev.reputation);
    this.prev = { money: gm.money, reputation: gm.reputation };
    this.setTier(gm.getBuildingTier());
  }

  private setGauge(id: string, v: number, prevV: number): void {
    const g = this.el[id];
    (g.querySelector('.fill') as HTMLElement).style.width = (v <= 0 ? 0 : Math.max(v, 6)) + '%';
    const trend = g.querySelector('.trend') as HTMLElement;
    trend.textContent = v > prevV ? '▲' : v < prevV ? '▼' : '';
    const isGood = v > prevV;
    trend.className = 'trend ' + (v === prevV ? '' : isGood ? 'up' : 'down');
    (g.querySelector('.label') as HTMLElement).textContent = GAUGE_ICONS[id] + ' ' + v;
    g.classList.toggle('critical', v < 20);
  }

  setDay(d: number, phase: 'dawn' | 'day' | 'dusk' | 'night' = 'night'): void {
    const icon = phase === 'day' ? '☀️ ' : phase === 'dawn' ? '🌅 ' : phase === 'dusk' ? '🌇 ' : '🌙 ';
    this.el['day'].textContent = icon + 'J' + d;
  }

  setDayProgress(p: number, phase: 'dawn' | 'day' | 'dusk' | 'night'): void {
    const fill = this.el['day-progress-fill'];
    fill.style.width = Math.max(0, Math.min(100, p * 100)) + '%';
    fill.className = 'phase-' + phase;
  }

  setTier(tier: BuildingTier): void {
    const b = this.el['tier-badge'];
    b.textContent = TIER_NAMES[tier];
    b.className = 'tier-' + tier;
  }

  refreshPause(gm: GameManager): void {
    this.el['btn-pause'].textContent = gm.paused ? '▶' : '⏸';
    this.el['btn-pause'].setAttribute('aria-label', gm.paused ? 'Reprendre' : 'Pause');
  }

  refreshSpeed(gm: GameManager): void {
    this.el['btn-speed'].textContent = '×' + gm.speed;
    this.el['btn-speed'].classList.toggle('active', gm.speed >= 2);
  }

  refreshMysteries(mysteryCount: number): void {
    const btn = this.el['btn-magnifier'];
    const badge = this.el['cta-badge'];
    btn.classList.toggle('has-mystery', mysteryCount > 0);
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

  private questLabel(q: QuestData): string {
    return q.part && q.parts ? `Partie ${q.part}/${q.parts} · ${q.title}` : q.title;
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
    t.textContent = this.questLabel(q);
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
    title.textContent = this.questLabel(q);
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

  updateBubbles(queue: PendingQuest[], camera: THREE.Camera, dom: HTMLElement): void {
    const w = dom.clientWidth || window.innerWidth;
    const h = dom.clientHeight || window.innerHeight;
    const isPortrait = w < 680;
    const usedYLeft: number[] = [];
    const usedYRight: number[] = [];
    const minGap = isPortrait ? 58 : 66;

    for (const p of queue) {
      const el = p.bubbleEl;
      const apt = p.apartment;
      if (!el || !apt) continue;

      const world = apt.getBubbleAnchorWorld();
      this.projVec.copy(world).project(camera);

      const sx = (this.projVec.x * 0.5 + 0.5) * w;
      const sy = (-this.projVec.y * 0.5 + 0.5) * h;

      const isLeft = apt.column === 0;
      const bw = el.offsetWidth || (isPortrait ? 148 : 178);
      const bh = el.offsetHeight || 52;

      let tx: number;
      if (isPortrait) {
        tx = isLeft ? 8 : Math.max(8, w - bw - 8);
      } else {
        tx = isLeft ? sx - bw - 14 : sx + 14;
        tx = Math.max(12, Math.min(w - bw - 12, tx));
      }

      let ty = sy - bh * 0.5;
      const minY = 74;
      const maxY = h - (isPortrait ? 146 : 126) - bh;
      ty = Math.max(minY, Math.min(maxY, ty));

      // Simple vertical anti-overlap per side
      const list = isLeft ? usedYLeft : usedYRight;
      for (const prevY of list) {
        if (Math.abs(ty - prevY) < minGap) {
          ty = Math.min(maxY, prevY + minGap);
        }
      }
      list.push(ty);

      el.style.transform = `translate3d(${Math.round(tx)}px, ${Math.round(ty)}px, 0)`;

      const crit = apt.criticality;
      el.classList.toggle('urgent', crit > 0.65);
      const fill = el.querySelector('.qb-bar-fill') as HTMLElement | null;
      if (fill) fill.style.width = Math.max(4, Math.round((1 - crit) * 100)) + '%';
      const badge = el.querySelector('.qb-badge') as HTMLElement | null;
      if (badge && !p.data.mystery) {
        const secs = Math.max(1, Math.ceil((1 - crit) * 25));
        badge.textContent = crit > 0.6 ? String(secs) : '!';
      }
    }
  }

  showSheet(p: PendingQuest, who: string): void {
    this.hideLodge();
    const q = p.data;
    const gm = GameManager.instance;
    this.el['sh-name'].textContent = who;
    const res = p.apartment?.resident;
    const portraitBox = this.el['sh-portrait'] as HTMLElement;
    portraitBox.style.borderColor = res?.color ?? '#f4c563';
    portraitBox.style.background = `radial-gradient(circle at 35% 30%, #fff7e0, ${res?.color ?? '#d9c9a8'}55)`;
    const pImg = this.el['sh-portrait-img'] as HTMLImageElement;
    pImg.src = ArtLoader.base() + 'sprites/portrait_' + (res?.id ?? q.residentId) + '.png';

    const trustVal = res ? gm.getTrust(res.id) : 0;
    const trustEl = this.el['sh-trust'];
    const stars = trustVal > 0 ? '★'.repeat(trustVal) + ' ' : trustVal < 0 ? '⛈ ' : '';
    trustEl.textContent = stars + GameRules.trustLabel(trustVal);
    trustEl.className = 'trust-pill ' + (trustVal > 0 ? 'pos' : trustVal < 0 ? 'neg' : 'neu');

    this.el['sh-title'].textContent = this.questLabel(q);
    this.el['sh-desc'].textContent = q.description;
    const loreEl = this.el['sh-lore'];
    loreEl.textContent = res?.lore ?? '';
    loreEl.className = 'lore' + (res?.tone ? ' tone-' + res.tone : '') + (res?.lore ? '' : ' hidden');
    const choicesEl = this.el['sh-choices'];
    choicesEl.innerHTML = '';
    q.choices.forEach((c) => {
      if (q.mystery) return;
      const b = document.createElement('button');
      b.className = 'choice';
      const label = document.createElement('div');
      label.className = 'choice-label';
      label.textContent = c.label;
      const deltas = document.createElement('div');
      deltas.className = 'delta-line';
      deltas.appendChild(deltaSpan(c.money, '💰', false));
      deltas.appendChild(deltaSpan(c.reputation, '⭐', false));
      b.append(label, deltas);
      b.onclick = () => this.cb.onChoice(p, c);
      choicesEl.appendChild(b);
    });
    const invBtn = this.el['btn-investigate'] as HTMLButtonElement;
    invBtn.classList.toggle('hidden', !q.mystery);
    invBtn.onclick = () => this.cb.onInvestigate(p);
    this.el['sheet-backdrop'].classList.remove('hidden');
    this.el['sheet'].classList.remove('hidden');
    this.onSheetOpened?.();
  }

  hideSheet(): void {
    this.el['sheet'].classList.add('hidden');
    this.el['sheet-backdrop'].classList.add('hidden');
  }

  showAgenda(vm: AgendaView, items: LodgeItem[]): void {
    this.lodgeMode = 'agenda';
    this.renderAgenda(vm, items);
    this.el['lodge-backdrop'].classList.remove('hidden');
    this.el['agenda'].classList.remove('hidden');
  }

  showPhone(items: LodgeItem[]): void {
    this.lodgeMode = 'phone';
    this.renderPhoneItems(items);
    this.el['lodge-backdrop'].classList.remove('hidden');
    this.el['phone'].classList.remove('hidden');
  }

  hideLodge(): void {
    this.lodgeMode = null;
    this.el['agenda'].classList.add('hidden');
    this.el['phone'].classList.add('hidden');
    this.el['council'].classList.add('hidden');
    this.el['lodge-backdrop'].classList.add('hidden');
  }

  isLodgeOpen(): boolean {
    return this.lodgeMode !== null;
  }

  refreshLodgeItems(items: LodgeItem[]): void {
    if (this.lodgeMode === 'agenda') this.renderAgendaItems(items);
    else if (this.lodgeMode === 'phone') this.renderPhoneItems(items);
  }

  refreshAgendaProgress(progress: number, phase: DayPhase, day: number): void {
    if (this.lodgeMode !== 'agenda') return;
    const meta = PHASE_META[phase];
    this.el['ag-day'].textContent = meta.icon + ' J' + day + ' · ' + meta.label;
    (this.el['ag-progress-fill'] as HTMLElement).style.width = Math.round(progress * 100) + '%';
    for (const row of Array.from(this.el['ag-routines'].children)) {
      row.classList.toggle('current', (row as HTMLElement).dataset.phase === phase);
    }
  }

  refreshPhoneBadge(n: number): void {
    const badge = this.el['phone-badge'];
    badge.classList.toggle('hidden', n <= 0);
    badge.textContent = String(n);
  }

  showCouncil(vm: CouncilView): void {
    this.lodgeMode = 'council';
    this.renderCouncil(vm);
    this.el['lodge-backdrop'].classList.remove('hidden');
    this.el['council'].classList.remove('hidden');
  }

  refreshCouncil(vm: CouncilView): void {
    if (this.lodgeMode !== 'council') return;
    this.renderCouncil(vm);
  }

  refreshCouncilBadge(due: boolean): void {
    this.el['council-badge'].classList.toggle('hidden', !due);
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

  showInvestigation(_p: PendingQuest, c: CaseData | null): void {
    this.el['inv-briefing'].textContent = c?.briefing ?? 'Affaire classée sans preuves.';
    this.cluesRead = 0;
    this.cluesTotal = c?.clues.length ?? 3;
    this.updateClueCount();
    const cluesEl = this.el['inv-clues'];
    const susEl = this.el['inv-suspects'];
    cluesEl.innerHTML = '';
    susEl.innerHTML = '';
    (c?.clues ?? []).forEach((clue, i) => {
      const b = document.createElement('button');
      b.className = 'inv-btn clue-btn';
      const check = document.createElement('span');
      check.className = 'clue-check hidden';
      check.textContent = '✓';
      const label = document.createElement('span');
      label.textContent = 'Indice ' + (i + 1);
      b.append(check, label);
      b.onclick = () => this.cb.onClue(i, 'Indice ' + (i + 1) + ' : ' + clue);
      cluesEl.appendChild(b);
    });
    (c?.suspects ?? []).forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'inv-btn inv-suspect';
      b.textContent = 'Accuser : ' + s;
      b.disabled = true;
      b.onclick = () => this.cb.onSuspect(i);
      susEl.appendChild(b);
    });
    this.setSuspectsEnabled(false);
    this.el['investigation'].classList.remove('hidden');
  }

  private updateClueCount(): void {
    this.el['inv-count'].textContent = 'Indices : ' + this.cluesRead + '/' + this.cluesTotal;
  }

  markClueRead(i: number): void {
    const btn = this.el['inv-clues'].children[i] as HTMLElement | undefined;
    if (btn) {
      const chk = btn.querySelector('.clue-check');
      if (chk && chk.classList.contains('hidden')) {
        chk.classList.remove('hidden');
        this.cluesRead++;
        this.updateClueCount();
      }
    }
    if (this.cluesRead > 0) this.setSuspectsEnabled(true);
  }

  setSuspectsEnabled(on: boolean): void {
    this.el['inv-note'].classList.toggle('hidden', on);
    for (const b of Array.from(this.el['inv-suspects'].querySelectorAll('button'))) {
      (b as HTMLButtonElement).disabled = !on;
    }
  }

  hideInvestigation(): void {
    this.el['investigation'].classList.add('hidden');
  }

  showClue(text: string): void {
    this.el['inv-info'].textContent = text;
  }

  toast(msg: string): void {
    const t = this.el['toast'];
    t.textContent = msg;
    t.classList.remove('hidden');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => t.classList.add('hidden'), 3000);
  }

  floatText(text: string, cls: 'pos' | 'neg'): void {
    const layer = this.el['float-layer'];
    const f = document.createElement('div');
    f.className = 'float-text ' + cls;
    f.textContent = text;
    f.style.left = 50 + (Math.random() * 16 - 8) + '%';
    layer.appendChild(f);
    window.setTimeout(() => f.remove(), 1200);
  }

  flash(color: string): void {
    const f = this.el['flash'];
    f.style.background = color;
    f.classList.remove('hidden');
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
  }

  showGameOver(gm: GameManager): void {
    const isRecord = SaveSystem.submitScore(gm.day);
    const best = SaveSystem.getBest();
    const medal = gm.day >= 10 ? '🥇' : gm.day >= 5 ? '🥈' : gm.day >= 3 ? '🥉' : '🎫';
    this.el['over-medal'].textContent = medal;
    const reason = gm.reputation <= 0 ? 'Réputation à 0 : vous êtes viré.' : 'Faillite du syndic.';
    this.el['over-text'].textContent =
      'Partie terminée\n' + reason + '\nJours tenus : ' + gm.day + '\nQuêtes résolues : ' + gm.questsResolved;
    this.el['over-best'].textContent = (isRecord ? '🏆 Nouveau record ! ' : 'Record : ') + best + ' jour(s)';
    this.el['gameover'].classList.remove('hidden');
  }

  showPauseMenu(): void {
    this.el['pausemenu'].classList.remove('hidden');
  }

  hidePauseMenu(): void {
    this.el['pausemenu'].classList.add('hidden');
  }

  showSettings(fromPause: boolean): void {
    this.settingsFromPause = fromPause;
    if (fromPause) this.hidePauseMenu();
    this.refreshUpdateRow();
    this.el['settings'].classList.remove('hidden');
  }

  private refreshUpdateRow(): void {
    const row = this.el['set-update'];
    const info = getApkUpdate();
    if (!info) {
      row.classList.add('hidden');
      return;
    }
    row.classList.remove('hidden');
    row.textContent = '';
    const label = document.createElement('span');
    label.textContent = 'Mise à jour : build ' + info.build + ' — ';
    const a = document.createElement('a');
    a.href = info.apkUrl;
    a.textContent = "Télécharger l'APK";
    a.target = '_blank';
    a.rel = 'noopener';
    row.append(label, a);
  }

  hideSettings(): void {
    this.el['settings'].classList.add('hidden');
    if (this.settingsFromPause) this.showPauseMenu();
  }
}

function deltaSpan(v: number, icon: string, invertColor: boolean): HTMLElement {
  const s = document.createElement('span');
  if (v === 0) return s;
  const good = invertColor ? v < 0 : v > 0;
  s.className = 'delta ' + (good ? 'pos' : 'neg');
  s.textContent = (v > 0 ? '+' : '') + v + ' ' + icon;
  return s;
}

function tagSpan(text: string): HTMLElement {
  const s = document.createElement('span');
  s.className = 'delta pos';
  s.textContent = text;
  return s;
}
