import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import type { Settings } from '../core/GameConfig';
import { loadSettings } from '../core/GameConfig';
import { SaveSystem } from '../core/SaveSystem';
import { getApkUpdate } from '../updater';
import type { BuildingTier, CaseData, QuestChoice, QuestData } from '../core/types';
import type { PendingQuest } from '../systems/QuestSystem';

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
}

const GAUGE_ICONS: Record<string, string> = { 'g-money': '💰', 'g-rep': '⭐', 'g-susp': '👁' };
const TIER_NAMES: Record<BuildingTier, string> = {
  0: 'Crise',
  1: 'Niv. 1',
  2: 'Rénové',
  3: 'Prestige'
};

export class UI {
  static instance: UI;

  private cb!: UICallbacks;
  private el = {} as Record<string, HTMLElement>;
  private toastTimer: number | undefined;
  private prev = { money: 50, reputation: 50, suspicion: 0 };
  private cluesRead = 0;
  private cluesTotal = 3;
  private settingsFromPause = false;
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
          <div class="gauge" id="g-susp" aria-label="Suspicion"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
        </div>
        <div class="hud-meta">
          <div id="day-pill"><span id="day">🌙 J1</span><span id="tier-badge">Niv. 1</span></div>
          <div class="hud-actions">
            <button class="hbtn" id="btn-pause" aria-label="Pause" title="Pause">⏸</button>
            <button class="hbtn" id="btn-speed" aria-label="Vitesse" title="Vitesse">×1</button>
          </div>
        </div>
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
      'bubbles-layer', 'float-layer', 'flash', 'hud', 'g-money', 'g-rep', 'g-susp', 'day', 'tier-badge',
      'btn-pause', 'btn-speed', 'btn-magnifier', 'cta-badge', 'lobby', 'empty-state', 'queue',
      'sheet-backdrop', 'sheet', 'btn-sheet-close', 'sh-portrait', 'sh-portrait-img', 'sh-name', 'sh-trust',
      'sh-lore', 'sh-title', 'sh-desc', 'sh-choices', 'btn-investigate',
      'investigation', 'inv-briefing', 'inv-count', 'inv-clues', 'inv-info', 'inv-note', 'inv-suspects',
      'gameover', 'over-logo', 'over-medal', 'over-text', 'over-best', 'btn-restart', 'btn-title',
      'pausemenu', 'btn-resume', 'btn-settings-pause', 'btn-quit',
      'settings', 'set-sfx', 'set-haptics', 'set-textsize', 'set-motion', 'set-update', 'btn-settings-close',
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
    this.setGauge('g-money', gm.money, this.prev.money, false);
    this.setGauge('g-rep', gm.reputation, this.prev.reputation, false);
    this.setGauge('g-susp', gm.suspicion, this.prev.suspicion, true);
    this.prev = { money: gm.money, reputation: gm.reputation, suspicion: gm.suspicion };
    this.setTier(gm.getBuildingTier());
  }

  private setGauge(id: string, v: number, prevV: number, highIsBad: boolean): void {
    const g = this.el[id];
    (g.querySelector('.fill') as HTMLElement).style.width = (v <= 0 ? 0 : Math.max(v, 6)) + '%';
    const trend = g.querySelector('.trend') as HTMLElement;
    trend.textContent = v > prevV ? '▲' : v < prevV ? '▼' : '';
    const isGood = highIsBad ? v < prevV : v > prevV;
    trend.className = 'trend ' + (v === prevV ? '' : isGood ? 'up' : 'down');
    (g.querySelector('.label') as HTMLElement).textContent = GAUGE_ICONS[id] + ' ' + v;
    const isCritical = highIsBad ? v >= 75 : v < 20;
    g.classList.toggle('critical', isCritical);
  }

  setDay(d: number, phase: 'dawn' | 'day' | 'dusk' | 'night' = 'night'): void {
    const icon = phase === 'day' ? '☀️ ' : phase === 'dawn' ? '🌅 ' : phase === 'dusk' ? '🌇 ' : '🌙 ';
    this.el['day'].textContent = icon + 'J' + d;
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
      deltas.appendChild(deltaSpan(c.suspicion, '👁', true));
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
