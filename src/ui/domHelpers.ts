import { deltaInfo } from './ux';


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
