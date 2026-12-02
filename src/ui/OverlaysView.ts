import { GameManager } from '../core/GameManager';
import { SaveSystem } from '../core/SaveSystem';
import { loadSettings } from '../core/GameConfig';
import type { Settings } from '../core/GameConfig';
import { getApkUpdate } from '../updater';
import { decoIcon } from './icons';
import { gameOverText, medalFor } from './ux';
import type { UICallbacks } from './viewModels';

export class OverlaysView {
  private cb!: UICallbacks;
  private toastTimer: number | undefined;
  private settingsFromPause = false;

  constructor(private el: Record<string, HTMLElement>) {}

  init(cb: UICallbacks): void {
    this.cb = cb;
    (this.el['btn-restart'] as HTMLButtonElement).onclick = () => cb.onRestart();
    (this.el['btn-title'] as HTMLButtonElement).onclick = () => cb.onQuitToTitle();
    (this.el['pause-backdrop'] as HTMLElement).onclick = () => cb.onResume();
    (this.el['btn-resume'] as HTMLButtonElement).onclick = () => cb.onResume();
    (this.el['btn-quit'] as HTMLButtonElement).onclick = () => cb.onQuitToTitle();
    (this.el['btn-settings-pause'] as HTMLButtonElement).onclick = () => this.showSettings(true);
    (this.el['btn-admin-pause'] as HTMLButtonElement).onclick = () => cb.onAdmin();
    (this.el['btn-settings-log'] as HTMLButtonElement).onclick = () => cb.onToggleBalanceLog?.();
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
  toast(msg: string): void {
    const t = this.el['toast'];
    t.textContent = msg;
    t.classList.remove('hidden');
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => t.classList.add('hidden'), 3000);
  }

  private floatActive = 0;

  floatText(text: string, cls: 'pos' | 'neg'): void {
    const layer = this.el['float-layer'];
    const slot = this.floatActive++;
    const f = document.createElement('div');
    f.className = 'float-text ' + cls;
    f.textContent = text;
    f.style.left = 50 + ((slot % 3) - 1) * 8 + '%';
    f.style.marginTop = (slot % 4) * 1.85 + 'rem';
    layer.appendChild(f);
    window.setTimeout(() => {
      f.remove();
      this.floatActive = Math.max(0, this.floatActive - 1);
    }, 1200);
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
    this.el['over-medal'].innerHTML = medalFor(gm.day);
    this.el['over-text'].textContent = gameOverText(gm);
    this.el['over-best'].innerHTML =
      (isRecord ? decoIcon('trophy', 'ico-sm') + ' Nouveau record ! ' : 'Record : ') + best + ' jour(s)';
    this.el['gameover'].classList.remove('hidden');
  }

  showPauseMenu(): void {
    this.el['pause-backdrop'].classList.remove('hidden');
    this.el['pausemenu'].classList.remove('hidden');
  }

  hidePauseMenu(): void {
    this.el['pause-backdrop'].classList.add('hidden');
    this.el['pausemenu'].classList.add('hidden');
  }

  showSettings(fromPause: boolean): void {
    this.settingsFromPause = fromPause;
    if (fromPause) this.hidePauseMenu();
    this.el['settings'].classList.toggle('over-title', !fromPause);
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
