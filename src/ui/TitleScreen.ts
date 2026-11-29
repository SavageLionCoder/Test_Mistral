import { ArtLoader } from '../utils/ArtLoader';
import { SaveSystem } from '../core/SaveSystem';

export interface TitleInfo {
  hasSave: boolean;
  best: number;
  buildingName: string;
}

export interface TitleCallbacks {
  onContinue: () => void;
  onNewGame: () => void;
  onSettings: () => void;
}

export class TitleScreen {
  private el: HTMLElement | null = null;

  build(root: HTMLElement, info: TitleInfo): void {
    const div = document.createElement('div');
    div.id = 'title';
    div.innerHTML = `
      <img class="title-logo" src="${ArtLoader.base()}sprites/logo.png" alt="Le Concierge" />
      <h1>LE CONCIERGE</h1>
      <p class="tagline">Gérez l'immeuble « ${info.buildingName} »… sans vous faire virer.</p>
      <div class="title-best">🏆 Record : ${info.best} jour(s)</div>
      <div class="title-building">
        <span class="b-name">🏢 ${info.buildingName}</span>
        <span class="b-state">Débloqué</span>
      </div>
      <div class="title-buttons">
        ${info.hasSave ? '<button id="btn-continue" class="tbtn primary">Continuer</button>' : ''}
        <button id="btn-newgame" class="tbtn primary">Nouvelle partie</button>
        <button id="btn-tsettings" class="tbtn">⚙ Réglages</button>
      </div>
      <p class="hint">Sauvegarde automatique · mise à jour auto via GitHub</p>`;
    root.appendChild(div);
    this.el = div;
  }

  init(cb: TitleCallbacks): void {
    if (!this.el) return;
    const q = (id: string) => this.el!.querySelector(id) as HTMLElement | null;
    q('#btn-continue')?.addEventListener('click', () => cb.onContinue());
    q('#btn-newgame')?.addEventListener('click', () => cb.onNewGame());
    q('#btn-tsettings')?.addEventListener('click', () => cb.onSettings());
  }

  hide(): void {
    this.el?.remove();
    this.el = null;
  }
}
