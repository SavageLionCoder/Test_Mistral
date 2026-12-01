import { SaveSystem } from '../core/SaveSystem';
import type { TutorialStepData } from '../core/types';

const TUTO_KEY = 'leconcierge_tuto';

export class Tutorial {
  static isDone(): boolean {
    return SaveSystem.getFlag(TUTO_KEY);
  }

  private static markDone(): void {
    SaveSystem.setFlag(TUTO_KEY);
  }

  private root: HTMLElement;
  private el: HTMLElement | null = null;
  private step = -1;
  onVisibilityChange?: (visible: boolean) => void;

  constructor(root: HTMLElement, private steps: TutorialStepData[]) {
    this.root = root;
  }

  isVisible(): boolean {
    return !!this.el && !this.el.classList.contains('hidden');
  }

  start(): void {
    if (Tutorial.isDone()) return;
    this.build();
    this.showStep(0);
  }

  onFirstQuest(): void {
    if (!Tutorial.isDone()) this.showStep(0);
  }

  onSheetOpened(): void {
    if (!Tutorial.isDone() && this.step === 0) this.showStep(1);
  }

  onMysteryQueued(): void {
    if (!Tutorial.isDone() && this.step <= 1) this.showStep(2);
  }

  private build(): void {
    const div = document.createElement('div');
    div.id = 'tutorial';
    div.innerHTML = `
      <div class="tuto-card">
        <h3 id="tuto-title"></h3>
        <p id="tuto-text"></p>
        <button id="tuto-next"></button>
      </div>`;
    this.root.appendChild(div);
    this.el = div;
    div.querySelector('#tuto-next')!.addEventListener('click', () => this.next());
  }

  private showStep(i: number): void {
    if (!this.el || i >= this.steps.length) return;
    this.step = i;
    this.el.querySelector('#tuto-title')!.textContent = this.steps[i].title;
    this.el.querySelector('#tuto-text')!.textContent = this.steps[i].text;
    this.el.querySelector('#tuto-next')!.textContent = i === this.steps.length - 1 ? 'Compris !' : 'Suivant';
    this.el.classList.remove('hidden');
    this.onVisibilityChange?.(true);
  }

  private next(): void {
    if (this.step >= this.steps.length - 1) {
      Tutorial.markDone();
      this.hide();
    } else {
      this.showStep(this.step + 1);
    }
  }

  hide(): void {
    if (!this.el || this.el.classList.contains('hidden')) return;
    this.el.classList.add('hidden');
    this.onVisibilityChange?.(false);
  }
}
