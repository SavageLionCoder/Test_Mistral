import { ArtLoader } from '../utils/ArtLoader';
import type { GameManager } from '../core/GameManager';
import type { Settings } from '../core/GameConfig';
import { loadSettings } from '../core/GameConfig';
import { SaveSystem } from '../core/SaveSystem';
import { getApkUpdate } from '../updater';
import type { CaseData, QuestChoice, QuestData } from '../core/types';
import type { PendingQuest } from '../systems/QuestSystem';

export interface UICallbacks {
  onChoice: (p: PendingQuest, c: QuestChoice) => void;
  onInvestigate: (p: PendingQuest) => void;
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

export class UI {
  static instance: UI;

  private cb!: UICallbacks;
  private el = {} as Record<string, HTMLElement>;
  private toastTimer: number | undefined;
  private prev = { money: 50, reputation: 50, suspicion: 0 };
  private cluesRead = 0;
  private cluesTotal = 3;
  private settingsFromPause = false;
  public onSheetOpened: (() => void) | null = null;

  constructor() {
    UI.instance = this;
  }

  build(root: HTMLElement): void {
    root.insertAdjacentHTML(
      'beforeend',
      `<div id="float-layer"></div>
      <div id="flash"></div>
      <div id="hud">
        <div class="gauge" id="g-money"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
        <div class="gauge" id="g-rep"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
        <div class="gauge" id="g-susp"><div class="fill"></div><div class="label"></div><div class="trend"></div></div>
        <div id="day">Jour 1</div>
        <button class="hbtn" id="btn-pause">Pause</button>
        <button class="hbtn" id="btn-speed">x1</button>
        <button class="hbtn" id="btn-magnifier">Enq.</button>
      </div>
      <div id="lobby">
        <div id="lobby-title">Loge du concierge</div>
        <div id="empty-state" class="hidden">Tout est calme… pour l'instant.</div>
        <div id="queue"></div>
      </div>
      <div id="sheet" class="hidden">
        <div class="who"><div class="portrait" id="sh-portrait"></div><div class="name" id="sh-name"></div></div>
        <h2 id="sh-title"></h2>
        <p class="desc" id="sh-desc"></p>
        <div id="sh-choices"></div>
        <button id="btn-investigate" class="hidden">🔍 Lancer l'enquête</button>
      </div>
      <div id="investigation" class="hidden">
        <h1>ENQUÊTE</h1>
        <p id="inv-briefing"></p>
        <div id="inv-count">Indices inspectés : 0/3</div>
        <div id="inv-clues"></div>
        <div id="inv-info">Inspectez les indices puis choisissez un suspect.</div>
        <div id="inv-note">🔎 Inspectez d'abord les indices pour débloquer les suspects.</div>
        <div id="inv-suspects"></div>
      </div>
      <div id="gameover" class="hidden">
        <img id="over-logo" alt="Le Concierge" />
        <div id="over-medal"></div>
        <div id="over-text"></div>
        <div id="over-best"></div>
        <div class="row">
          <button id="btn-restart">Rejouer</button>
          <button id="btn-title">Titre</button>
        </div>
      </div>
      <div id="pausemenu" class="hidden">
        <h2>Pause</h2>
        <button id="btn-resume">Reprendre</button>
        <button id="btn-settings-pause">Réglages</button>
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
      'float-layer', 'flash', 'hud', 'g-money', 'g-rep', 'g-susp', 'day',
      'btn-pause', 'btn-speed', 'btn-magnifier', 'lobby', 'empty-state', 'queue',
      'sheet', 'sh-portrait', 'sh-name', 'sh-title', 'sh-desc', 'sh-choices', 'btn-investigate',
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
    this.setGauge('g-susp', gm.suspicion, this.prev.suspicion);
    this.prev = { money: gm.money, reputation: gm.reputation, suspicion: gm.suspicion };
  }

  private setGauge(id: string, v: number, prevV: number): void {
    const g = this.el[id];
    (g.querySelector('.fill') as HTMLElement).style.width = v + '%';
    const trend = g.querySelector('.trend') as HTMLElement;
    trend.textContent = v > prevV ? '▲' : v < prevV ? '▼' : '';
    trend.className = 'trend ' + (v > prevV ? 'up' : v < prevV ? 'down' : '');
    (g.querySelector('.label') as HTMLElement).textContent = GAUGE_ICONS[id] + ' ' + v;
    g.classList.toggle('critical', v < 20);
  }

  setDay(d: number): void {
    this.el['day'].textContent = 'Jour ' + d;
  }

  refreshPause(gm: GameManager): void {
    this.el['btn-pause'].textContent = gm.paused ? 'Reprendre' : 'Pause';
  }

  refreshSpeed(gm: GameManager): void {
    this.el['btn-speed'].textContent = 'x' + gm.speed;
  }

  setEmpty(empty: boolean): void {
    this.el['empty-state'].classList.toggle('hidden', !empty);
  }

  spawnCard(q: QuestData, who: string, onClick: () => void): HTMLElement {
    const card = document.createElement('div');
    card.className = 'card';
    const img = document.createElement('img');
    img.src = ArtLoader.base() + 'sprites/marker_' + q.id + '.png';
    img.alt = '';
    const t = document.createElement('div');
    t.className = 't';
    t.textContent = q.title;
    const w = document.createElement('div');
    w.className = 'w';
    w.textContent = who + (q.mystery ? '  [MYSTERE]' : '');
    card.append(img, t, w);
    card.onclick = onClick;
    this.el['queue'].appendChild(card);
    return card;
  }

  removeCard(el: HTMLElement): void {
    el.classList.add('out');
    window.setTimeout(() => el.remove(), 250);
  }

  showSheet(p: PendingQuest, who: string): void {
    const q = p.data;
    this.el['sh-name'].textContent = who;
    const res = p.apartment?.resident;
    (this.el['sh-portrait'] as HTMLElement).style.background = res?.color ?? '#999';
    this.el['sh-title'].textContent = q.title;
    this.el['sh-desc'].textContent = q.description;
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
      deltas.appendChild(deltaSpan(c.money, '💰'));
      deltas.appendChild(deltaSpan(c.reputation, '⭐'));
      deltas.appendChild(deltaSpan(c.suspicion, '👁'));
      b.append(label, deltas);
      b.onclick = () => this.cb.onChoice(p, c);
      choicesEl.appendChild(b);
    });
    const invBtn = this.el['btn-investigate'] as HTMLButtonElement;
    invBtn.classList.toggle('hidden', !q.mystery);
    invBtn.onclick = () => this.cb.onInvestigate(p);
    this.el['sheet'].classList.remove('hidden');
    this.onSheetOpened?.();
  }

  hideSheet(): void {
    this.el['sheet'].classList.add('hidden');
  }

  showInvestigation(p: PendingQuest, c: CaseData | null): void {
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
    this.el['inv-count'].textContent = 'Indices inspectés : ' + this.cluesRead + '/' + this.cluesTotal;
  }

  markClueRead(i: number): void {
    const btn = this.el['inv-clues'].children[i] as HTMLElement | undefined;
    if (btn) btn.querySelector('.clue-check')?.classList.remove('hidden');
    this.cluesRead++;
    this.updateClueCount();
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

function deltaSpan(v: number, icon: string): HTMLElement {
  const s = document.createElement('span');
  if (v === 0) return s;
  s.className = 'delta ' + (v > 0 ? 'pos' : 'neg');
  s.textContent = (v > 0 ? '+' : '') + v + ' ' + icon;
  return s;
}
