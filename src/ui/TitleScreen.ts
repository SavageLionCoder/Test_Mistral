import { ArtLoader } from '../utils/ArtLoader';
import { decoIcon } from './icons';
import { titleHtml } from './ux';
import type { TitleInfo } from './ux';

export type { TitleInfo } from './ux';

export interface TitleCallbacks {
  onContinue: () => void;
  onNewGame: () => void;
  onSettings: () => void;
  onAdmin: () => void;
}

export class TitleScreen {
  private el: HTMLElement | null = null;
  private hasSave = false;

  build(root: HTMLElement, info: TitleInfo): void {
    this.hasSave = info.hasSave;
    const div = document.createElement('div');
    div.id = 'title';
    div.innerHTML = titleHtml(info, ArtLoader.base() + 'sprites/logo.png');
    if (!import.meta.env.DEV) div.querySelector('#btn-tadmin')?.classList.add('hidden');
    root.appendChild(div);
    this.el = div;
  }

  init(cb: TitleCallbacks): void {
    if (!this.el) return;
    const q = (id: string) => this.el!.querySelector(id) as HTMLElement | null;
    q('#btn-continue')?.addEventListener('click', () => cb.onContinue());
    const newGame = q('#btn-newgame') as HTMLButtonElement | null;
    let armed = false;
    let timer: number | undefined;
    newGame?.addEventListener('click', () => {
      if (this.hasSave && !armed) {
        armed = true;
        newGame.innerHTML = decoIcon('alert', 'ico-sm') + ' Confirmer : écraser la sauvegarde ?';
        newGame.classList.add('danger');
        timer = window.setTimeout(() => {
          armed = false;
          newGame.textContent = 'Nouvelle partie';
          newGame.classList.remove('danger');
        }, 4000);
        return;
      }
      window.clearTimeout(timer);
      cb.onNewGame();
    });
    q('#btn-tsettings')?.addEventListener('click', () => cb.onSettings());
    q('#btn-tadmin')?.addEventListener('click', () => cb.onAdmin());
  }

  hide(): void {
    this.el?.remove();
    this.el = null;
  }
}
