const TUTO_KEY = 'leconcierge_tuto';

const STEPS = [
  {
    title: 'Bienvenue, concierge ! 👋',
    text: "Une doléance arrive en bas de l'écran (ou sur l'immeuble). Touchez la carte ou l'appartement pour la lire."
  },
  {
    title: 'Choisissez bien ⚖️',
    text: 'Chaque choix affiche son impact avant de cliquer : 💰 argent, ⭐ réputation, 👁 suspicion. La réputation ou l’argent à 0 = game over.'
  },
  {
    title: 'Les mystères 🔍',
    text: "Un « ? » violet = enquête. Bouton Enq. (loupe) : zoomez, inspectez les 3 indices, puis désignez le coupable parmi 3 suspects."
  }
];

export class Tutorial {
  static isDone(): boolean {
    try {
      return !!localStorage.getItem(TUTO_KEY);
    } catch {
      return false;
    }
  }

  private static markDone(): void {
    try {
      localStorage.setItem(TUTO_KEY, '1');
    } catch {
      /* ignore */
    }
  }

  private root: HTMLElement;
  private el: HTMLElement | null = null;
  private step = -1;

  constructor(root: HTMLElement) {
    this.root = root;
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
    if (!this.el || i >= STEPS.length) return;
    this.step = i;
    this.el.querySelector('#tuto-title')!.textContent = STEPS[i].title;
    this.el.querySelector('#tuto-text')!.textContent = STEPS[i].text;
    this.el.querySelector('#tuto-next')!.textContent = i === STEPS.length - 1 ? 'Compris !' : 'Suivant';
    this.el.classList.remove('hidden');
  }

  private next(): void {
    if (this.step >= STEPS.length - 1) {
      Tutorial.markDone();
      this.hide();
    } else {
      this.showStep(this.step + 1);
    }
  }

  hide(): void {
    this.el?.classList.add('hidden');
  }
}
