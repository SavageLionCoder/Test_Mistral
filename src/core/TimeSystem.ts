import { CONFIG } from './GameConfig';

export class TimeSystem {
  private t = 0;
  raining = false;

  constructor(private onDay: () => void) {}

  update(dt: number): void {
    this.t += dt;
    if (this.t >= CONFIG.dayDuration) {
      this.t = 0;
      this.raining = Math.random() < 0.3;
      this.onDay();
    }
  }

  get progress(): number {
    return this.t / CONFIG.dayDuration;
  }

  get isNight(): boolean {
    return this.progress > 0.6;
  }
}
