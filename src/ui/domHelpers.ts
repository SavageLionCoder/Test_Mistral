import { deltaInfo } from './ux';
import { decoIcon } from './icons';
import type { DecoIconName } from './icons';

export function deltaSpan(v: number, icon: string, invertColor: boolean): HTMLElement {
  const s = document.createElement('span');
  const info = deltaInfo(v, icon, invertColor);
  if (!info) return s;
  s.className = 'delta ' + info.cls;
  if (icon.includes('<svg')) {
    s.innerHTML = info.text;
  } else {
    s.textContent = info.text;
  }
  return s;
}

export function tagSpan(text: string, icon?: DecoIconName): HTMLElement {
  const s = document.createElement('span');
  s.className = 'delta pos';
  if (icon) {
    s.innerHTML = decoIcon(icon, 'ico-xs') + ' ';
    s.appendChild(document.createTextNode(text));
  } else if (text.includes('<svg')) {
    s.innerHTML = text;
  } else {
    s.textContent = text;
  }
  return s;
}
