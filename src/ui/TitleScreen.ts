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
  private scenarioId = 'lilas_classic';

  build(root: HTMLElement, info: TitleInfo): void {
    this.hasSave = info.hasSave;
    const div = document.createElement('div');
    div.id = 'title';
    div.innerHTML = titleHtml(info, ArtLoader.base() + 'sprites/logo.png');
    root.appendChild(div);
    this.el = div;
  }

  /** Chantier 09 — scénario sélectionné sur l'écran titre. */
  getSelectedScenario(): string {
    return this.scenarioId;
  }

  init(cb: TitleCallbacks): void {
    if (!this.el) return;
    const q = (id: string) => this.el!.querySelector(id) as HTMLElement | null;
    this.el.querySelectorAll<HTMLButtonElement>('.scenario-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.el!.querySelectorAll('.scenario-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.scenarioId = btn.dataset.scenario ?? 'lilas_classic';
      });
    });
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
