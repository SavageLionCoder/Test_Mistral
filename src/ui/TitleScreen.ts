import { ArtLoader } from '../utils/ArtLoader';
import { titleHtml } from './ux';
import type { TitleInfo } from './ux';

export type { TitleInfo } from './ux';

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
    div.innerHTML = titleHtml(info, ArtLoader.base() + 'sprites/logo.png');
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
