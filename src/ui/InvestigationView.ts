import type { CaseData } from '../core/types';
import type { PendingQuest } from '../systems/QuestSystem';
import type { UICallbacks } from './viewModels';

export class InvestigationView {
  private cb!: UICallbacks;
  private cluesRead = 0;
  private cluesTotal = 3;

  constructor(private el: Record<string, HTMLElement>) {}

  init(cb: UICallbacks): void {
    this.cb = cb;
    (this.el['btn-inv-close'] as HTMLButtonElement).onclick = () => cb.onCancelInvestigation();
    this.el['investigation'].onclick = (e) => {
      if (e.target === this.el['investigation']) cb.onCancelInvestigation();
    };
  }

  showInvestigation(_p: PendingQuest, c: CaseData | null, suspectLabels?: string[]): void {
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
    (suspectLabels ?? c?.suspects ?? []).forEach((s, i) => {
      const b = document.createElement('button');
      b.className = 'inv-btn inv-suspect';
      b.textContent = 'Accuser : ' + s + '  \u26a10-2 PA';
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
}
