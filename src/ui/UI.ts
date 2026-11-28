import { ArtLoader } from '../utils/ArtLoader';
import type { GameManager } from '../core/GameManager';
import type { CaseData, QuestChoice, QuestData } from '../core/types';
import type { PendingQuest } from '../systems/QuestSystem';

export interface UICallbacks {
  onChoice: (p: PendingQuest, c: QuestChoice) => void;
  onInvestigate: (p: PendingQuest) => void;
  onSuspect: (idx: number) => void;
  onClue: (text: string) => void;
  onPause: () => void;
  onSpeed: () => void;
  onMagnifier: () => void;
  onRestart: () => void;
}

export class UI {
  static instance: UI;

  private root!: HTMLElement;
  private cb!: UICallbacks;
  private el = {} as Record<string, HTMLElement>;
  private toastTimer: number | undefined;

  constructor() {
    UI.instance = this;
  }

  build(root: HTMLElement): void {
    this.root = root;
    root.insertAdjacentHTML(
      'beforeend',
      `<div id="hud">
        <div class="gauge" id="g-money"><div class="fill"></div><div class="label"></div></div>
        <div class="gauge" id="g-rep"><div class="fill"></div><div class="label"></div></div>
        <div class="gauge" id="g-susp"><div class="fill"></div><div class="label"></div></div>
        <div id="day">Jour 1</div>
        <button class="hbtn" id="btn-pause">Pause</button>
        <button class="hbtn" id="btn-speed">x1</button>
        <button class="hbtn" id="btn-magnifier">Enq.</button>
      </div>
      <div id="lobby"><div id="lobby-title">Loge du concierge</div><div id="queue"></div></div>
      <div id="sheet" class="hidden">
        <div class="who"><div class="portrait" id="sh-portrait"></div><div class="name" id="sh-name"></div></div>
        <h2 id="sh-title"></h2>
        <p class="desc" id="sh-desc"></p>
        <div id="sh-choices"></div>
        <button id="btn-investigate" class="hidden">Lancer l'enquête</button>
      </div>
      <div id="investigation" class="hidden">
        <h1>ENQUÊTE</h1>
        <p id="inv-briefing"></p>
        <div id="inv-clues"></div>
        <div id="inv-info">Inspectez les indices puis choisissez un suspect.</div>
        <div id="inv-suspects"></div>
      </div>
      <div id="gameover" class="hidden">
        <img id="over-logo" alt="Le Concierge" />
        <div id="over-text"></div>
        <button id="btn-restart">Rejouer</button>
      </div>
      <div id="toast" class="hidden"></div>`
    );
    for (const id of [
      'hud', 'g-money', 'g-rep', 'g-susp', 'day', 'btn-pause', 'btn-speed', 'btn-magnifier',
      'lobby', 'queue', 'sheet', 'sh-portrait', 'sh-name', 'sh-title', 'sh-desc', 'sh-choices', 'btn-investigate',
      'investigation', 'inv-briefing', 'inv-clues', 'inv-info', 'inv-suspects',
      'gameover', 'over-logo', 'over-text', 'btn-restart', 'toast'
    ]) {
      this.el[id] = root.querySelector('#' + id) as HTMLElement;
    }
    this.el['over-logo'].setAttribute('src', ArtLoader.base() + 'sprites/logo.png');
  }

  init(cb: UICallbacks): void {
    this.cb = cb;
    (this.el['btn-pause'] as HTMLButtonElement).onclick = () => cb.onPause();
    (this.el['btn-speed'] as HTMLButtonElement).onclick = () => cb.onSpeed();
    (this.el['btn-magnifier'] as HTMLButtonElement).onclick = () => cb.onMagnifier();
    (this.el['btn-restart'] as HTMLButtonElement).onclick = () => cb.onRestart();
  }

  refreshGauges(gm: GameManager): void {
    this.setGauge('g-money', gm.money, 'Argent ' + gm.money);
    this.setGauge('g-rep', gm.reputation, 'Rep ' + gm.reputation);
    this.setGauge('g-susp', gm.suspicion, 'Susp ' + gm.suspicion);
  }

  private setGauge(id: string, v: number, label: string): void {
    const g = this.el[id];
    (g.querySelector('.fill') as HTMLElement).style.width = v + '%';
    (g.querySelector('.label') as HTMLElement).textContent = label;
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
    el.remove();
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
    q.choices.forEach((c, i) => {
      if (q.mystery) return;
      const b = document.createElement('button');
      b.className = 'choice';
      b.textContent = c.label;
      b.onclick = () => this.cb.onChoice(p, c);
      choicesEl.appendChild(b);
    });
    const invBtn = this.el['btn-investigate'] as HTMLButtonElement;
    invBtn.classList.toggle('hidden', !q.mystery);
    invBtn.onclick = () => this.cb.onInvestigate(p);
    this.el['sheet'].classList.remove('hidden');
  }

  hideSheet(): void {
    this.el['sheet'].classList.add('hidden');
  }

  showInvestigation(p: PendingQuest, c: CaseData | null): void {
    this.el['inv-briefing'].textContent = c?.briefing ?? 'Affaire classée sans preuves.';
    const cluesEl = this.el['inv-clues'];
    const susEl = this.el['inv-suspects'];
    cluesEl.innerHTML = '';
    susEl.innerHTML = '';
    (c?.clues ?? []).forEach((clue, i) => {
      const b = document.createElement('button');
      b.className = 'inv-btn';
      b.textContent = 'Indice ' + (i + 1);
      b.onclick = () => this.cb.onClue('Indice ' + (i + 1) + ' : ' + clue);
      cluesEl.appendChild(b);
    });
    (c?.suspects ?? []).forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'inv-btn inv-suspect';
      b.textContent = 'Accuser : ' + s;
      b.onclick = () => this.cb.onSuspect(i);
      susEl.appendChild(b);
    });
    this.el['investigation'].classList.remove('hidden');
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

  showGameOver(gm: GameManager): void {
    const reason = gm.reputation <= 0 ? 'Réputation à 0 : vous êtes viré.' : 'Faillite du syndic.';
    this.el['over-text'].textContent =
      'Partie terminée\n' + reason + '\nJours tenus : ' + gm.day + '\nQuêtes résolues : ' + gm.questsResolved;
    this.el['gameover'].classList.remove('hidden');
  }
}
