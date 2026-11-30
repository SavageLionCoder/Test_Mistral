import { deltaInfo, timelineMarks } from './ux';


export function deltaSpan(v: number, icon: string, invertColor: boolean): HTMLElement {
  const s = document.createElement('span');
  const info = deltaInfo(v, icon, invertColor);
  if (!info) return s;
  s.className = 'delta ' + info.cls;
  s.textContent = info.text;
  return s;
}

export function tagSpan(text: string): HTMLElement {
  const s = document.createElement('span');
  s.className = 'delta pos';
  s.textContent = text;
  return s;
}

/** Remplit un conteneur de frise chronologique avec les repères horaires (6h, 12h, 18h). */
export function buildTimelineMarks(container: HTMLElement): void {
  container.innerHTML = '';
  for (const m of timelineMarks()) {
    const mark = document.createElement('span');
    mark.className = 'tl-mark' + (m.left === 0 ? ' tl-start' : '');
    mark.style.left = m.left + '%';
    const tick = document.createElement('span');
    tick.className = 'tl-tick';
    const label = document.createElement('span');
    label.className = 'tl-label';
    label.textContent = m.label;
    mark.append(tick, label);
    container.appendChild(mark);
  }
}
