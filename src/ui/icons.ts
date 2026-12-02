export type DecoIconName =
  | 'pause'
  | 'play'
  | 'key'
  | 'money'
  | 'reputation'
  | 'upkeep'
  | 'dawn'
  | 'day'
  | 'dusk'
  | 'night'
  | 'agenda'
  | 'phone'
  | 'council'
  | 'building'
  | 'clues'
  | 'settings'
  | 'admin'
  | 'trophy'
  | 'medal_gold'
  | 'medal_silver'
  | 'medal_bronze'
  | 'check'
  | 'cross'
  | 'wrench'
  | 'lock'
  | 'detective'
  | 'bank'
  | 'morale'
  | 'heart'
  | 'alert'
  | 'stairs'
  | 'light'
  | 'leaf'
  | 'brick'
  | 'scroll'
  | 'home'
  | 'briefcase'
  | 'sun_vac'
  | 'door'
  | 'shield'
  | 'sound'
  | 'sleep'
  | 'chart'
  | 'list'
  | 'person'
  | 'puzzle'
  | 'close'
  | 'clock'
  | 'flame'
  | 'spark'
  | 'calm'
  | 'handshake'
  | 'bug'
  | 'shady';

const PATHS: Record<DecoIconName, string> = {
  pause: '<rect x="5" y="4" width="4.5" height="16" rx="0.8" fill="currentColor" stroke="none"/><rect x="14.5" y="4" width="4.5" height="16" rx="0.8" fill="currentColor" stroke="none"/>',
  play: '<polygon points="6,4 20,12 6,20" fill="currentColor" stroke="none"/>',
  key: '<polygon points="12,2 16,6 12,10 8,6"/><circle cx="12" cy="6" r="1.4" fill="currentColor"/><line x1="12" y1="10" x2="12" y2="22"/><line x1="12" y1="16" x2="16" y2="16"/><line x1="12" y1="19.5" x2="15" y2="19.5"/>',
  money: '<polygon points="8,3 16,3 21,8 21,16 16,21 8,21 3,16 3,8"/><polygon points="12,7 16,12 12,17 8,12" fill="currentColor" fill-opacity="0.28"/><line x1="12" y1="7" x2="12" y2="17"/>',
  reputation: '<polygon points="12,2 14.6,9.4 22,12 14.6,14.6 12,22 9.4,14.6 2,12 9.4,9.4" fill="currentColor" fill-opacity="0.26"/>',
  upkeep: '<line x1="12" y1="3" x2="12" y2="13"/><polygon points="7,13 17,13 19,21 5,21"/><line x1="9" y1="17" x2="9" y2="21"/><line x1="15" y1="17" x2="15" y2="21"/>',
  dawn: '<line x1="2" y1="18" x2="22" y2="18"/><path d="M6,18 A6,6 0 0,1 18,18"/><line x1="12" y1="5" x2="12" y2="9"/><line x1="5.5" y1="8.5" x2="8" y2="11"/><line x1="18.5" y1="8.5" x2="16" y2="11"/>',
  day: '<circle cx="12" cy="12" r="4.5"/><line x1="12" y1="2.5" x2="12" y2="5.5"/><line x1="12" y1="18.5" x2="12" y2="21.5"/><line x1="2.5" y1="12" x2="5.5" y2="12"/><line x1="18.5" y1="12" x2="21.5" y2="12"/><line x1="5.2" y1="5.2" x2="7.4" y2="7.4"/><line x1="16.6" y1="16.6" x2="18.8" y2="18.8"/><line x1="18.8" y1="5.2" x2="16.6" y2="7.4"/><line x1="7.4" y1="16.6" x2="5.2" y2="18.8"/>',
  dusk: '<line x1="2" y1="17" x2="22" y2="17"/><path d="M7,17 A5,5 0 0,1 17,17"/><line x1="5" y1="20.5" x2="19" y2="20.5"/><line x1="12" y1="6" x2="12" y2="9"/>',
  night: '<path d="M16.5,14.5 A6.5,6.5 0 1,1 9.5,5.2 A5.2,5.2 0 0,0 16.5,14.5 Z" fill="currentColor" fill-opacity="0.22"/><polygon points="18,4 19,6.5 21.5,7.5 19,8.5 18,11 17,8.5 14.5,7.5 17,6.5" fill="currentColor" stroke="none"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="1"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="8" y1="3" x2="8" y2="7"/><line x1="16" y1="3" x2="16" y2="7"/><polygon points="12,13 15,16 12,19 9,16"/>',
  phone: '<path d="M5,11 C5,7 8,5 12,5 C16,5 19,7 19,11"/><path d="M3,11 L8,11 L8,14 L3,14 Z"/><path d="M16,11 L21,11 L21,14 L16,14 Z"/><path d="M7,19 L17,19 L15,12 L9,12 Z"/><circle cx="12" cy="15.5" r="1.4"/>',
  council: '<polygon points="12,3 21,8 3,8"/><line x1="6" y1="8" x2="6" y2="18"/><line x1="12" y1="8" x2="12" y2="18"/><line x1="18" y1="8" x2="18" y2="18"/><line x1="3" y1="18" x2="21" y2="18"/><line x1="2" y1="21" x2="22" y2="21"/>',
  building: '<polygon points="12,2 15,5 15,8 19,8 19,21 5,21 5,8 9,8 9,5"/><line x1="9" y1="12" x2="11" y2="12"/><line x1="13" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="11" y2="16"/><line x1="13" y1="16" x2="15" y2="16"/><rect x="10.5" y="18" width="3" height="3"/>',
  clues: '<circle cx="10.5" cy="10.5" r="6"/><polygon points="10.5,7.5 12.5,10.5 10.5,13.5 8.5,10.5"/><line x1="15" y1="15" x2="21" y2="21"/>',
  settings: '<polygon points="9,3 15,3 17,6.5 21,8 21,16 17,17.5 15,21 9,21 7,17.5 3,16 3,8 7,6.5"/><circle cx="12" cy="12" r="3.4"/>',
  admin: '<path d="M14.5,6.5 L19,11 L11,19 L6.5,14.5 Z"/><line x1="5" y1="19" x2="8" y2="16"/><circle cx="16.5" cy="7.5" r="1.4" fill="currentColor"/>',
  trophy: '<path d="M7,4 L17,4 L16,12 C16,14.5 14.2,16 12,16 C9.8,16 8,14.5 8,12 Z"/><path d="M7,6 L4,6 L4,9.5 C4,11 5.2,12 7,12"/><path d="M17,6 L20,6 L20,9.5 C20,11 18.8,12 17,12"/><line x1="12" y1="16" x2="12" y2="20"/><line x1="8" y1="20" x2="16" y2="20"/>',
  medal_gold: '<polygon points="8,3 16,3 20,9 16,15 8,15 4,9" fill="currentColor" fill-opacity="0.24"/><line x1="9" y1="15" x2="7" y2="22"/><line x1="15" y1="15" x2="17" y2="22"/><polygon points="12,6 14,9 12,12 10,9"/>',
  medal_silver: '<circle cx="12" cy="9.5" r="6"/><line x1="9" y1="15" x2="7" y2="22"/><line x1="15" y1="15" x2="17" y2="22"/><circle cx="12" cy="9.5" r="2.2"/>',
  medal_bronze: '<polygon points="12,3 18,9.5 12,16 6,9.5"/><line x1="9" y1="15" x2="7" y2="22"/><line x1="15" y1="15" x2="17" y2="22"/>',
  check: '<polyline points="4.5,12.5 9.5,17.5 19.5,6.5"/>',
  cross: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
  wrench: '<path d="M14.5,5.5 A4.5,4.5 0 0,0 10,11.5 L4.5,17 L7,19.5 L12.5,14 A4.5,4.5 0 0,0 18.5,9.5 L16,11.5 L14,9.5 Z"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="1"/><path d="M8,11 L8,7.5 A4,4 0 0,1 16,7.5 L16,11"/><circle cx="12" cy="16" r="1.4" fill="currentColor"/>',
  detective: '<line x1="3" y1="11" x2="21" y2="11"/><polygon points="6,11 8,5 16,5 18,11"/><circle cx="8.5" cy="16.5" r="2.6"/><circle cx="15.5" cy="16.5" r="2.6"/><line x1="11.1" y1="16.5" x2="12.9" y2="16.5"/>',
  bank: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><line x1="3" y1="10" x2="21" y2="10"/><line x1="7" y1="14.5" x2="11" y2="14.5"/>',
  morale: '<polygon points="12,3 20,9 17,20 7,20 4,9"/><polygon points="12,7 15.5,11 12,16 8.5,11" fill="currentColor" fill-opacity="0.24"/>',
  heart: '<polygon points="12,20 4,11 7.5,5.5 12,9.2 16.5,5.5 20,11" fill="currentColor" fill-opacity="0.22"/>',
  alert: '<polygon points="12,3 21,19 3,19"/><line x1="12" y1="9" x2="12" y2="14"/><circle cx="12" cy="16.8" r="1" fill="currentColor"/>',
  stairs: '<polyline points="4,20 9,20 9,15 14,15 14,10 19,10 19,5 21,5"/>',
  light: '<polygon points="8,14 16,14 18,6 6,6"/><line x1="12" y1="14" x2="12" y2="20"/><line x1="8" y1="20" x2="16" y2="20"/>',
  leaf: '<path d="M5,19 C5,10 11,4 19,4 C19,12 13,19 5,19 Z"/><line x1="5" y1="19" x2="14" y2="10"/>',
  brick: '<rect x="3" y="5" width="18" height="14"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="12" y1="5" x2="12" y2="12"/><line x1="8" y1="12" x2="8" y2="19"/><line x1="16" y1="12" x2="16" y2="19"/>',
  scroll: '<rect x="5" y="4" width="14" height="16" rx="1"/><line x1="8" y1="9" x2="16" y2="9"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
  home: '<polygon points="12,3 21,10 19,10 19,20 5,20 5,10 3,10"/><rect x="10" y="14" width="4" height="6"/>',
  briefcase: '<rect x="3" y="8" width="18" height="12" rx="1"/><path d="M9,8 L9,5 L15,5 L15,8"/><line x1="3" y1="13" x2="21" y2="13"/>',
  sun_vac: '<circle cx="12" cy="9" r="4"/><path d="M4,19 Q12,15 20,19"/>',
  door: '<rect x="6" y="3" width="12" height="18"/><circle cx="15" cy="12" r="1.2" fill="currentColor"/>',
  shield: '<polygon points="12,3 19,6 19,13 12,21 5,13 5,6"/>',
  sound: '<polygon points="4,9 9,9 14,5 14,19 9,15 4,15"/><path d="M17,9 A4,4 0 0,1 17,15"/>',
  sleep: '<path d="M15,15 A6,6 0 1,1 9,6 A4.5,4.5 0 0,0 15,15 Z"/>',
  chart: '<line x1="4" y1="20" x2="20" y2="20"/><rect x="6" y="12" width="3" height="8"/><rect x="10.5" y="7" width="3" height="13"/><rect x="15" y="10" width="3" height="10"/>',
  list: '<line x1="8" y1="6" x2="20" y2="6"/><line x1="8" y1="12" x2="20" y2="12"/><line x1="8" y1="18" x2="20" y2="18"/><polygon points="4.5,5 5.5,6 4.5,7 3.5,6" fill="currentColor"/><polygon points="4.5,11 5.5,12 4.5,13 3.5,12" fill="currentColor"/><polygon points="4.5,17 5.5,18 4.5,19 3.5,18" fill="currentColor"/>',
  person: '<circle cx="12" cy="8" r="3.6"/><path d="M5,20 C5,15.5 8,13.5 12,13.5 C16,13.5 19,15.5 19,20"/>',
  puzzle: '<polygon points="12,3 21,12 12,21 3,12"/><polygon points="12,8 16,12 12,16 8,12" fill="currentColor" fill-opacity="0.26"/>',
  close: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
  clock: '<circle cx="12" cy="12" r="8"/><polyline points="12,7 12,12 16,14"/>',
  flame: '<polygon points="12,3 17,12 12,21 7,12" fill="currentColor" fill-opacity="0.28"/><polygon points="12,8 14.5,12 12,16 9.5,12"/>',
  spark: '<polygon points="13,2 5,13 11,13 10,22 19,10 13,10" fill="currentColor" fill-opacity="0.24"/>',
  calm: '<line x1="4" y1="12" x2="20" y2="12"/><polygon points="12,4 16,8 12,12 8,8"/><polygon points="12,12 16,16 12,20 8,16"/>',
  handshake: '<polygon points="4,12 9,7 12,10 15,7 20,12 12,19"/>',
  bug: '<ellipse cx="12" cy="13" rx="4.5" ry="6"/><circle cx="12" cy="6" r="2"/><line x1="4" y1="10" x2="7.5" y2="11"/><line x1="4" y1="15" x2="7.5" y2="14.5"/><line x1="20" y1="10" x2="16.5" y2="11"/><line x1="20" y1="15" x2="16.5" y2="14.5"/>',
  shady: '<line x1="3" y1="11" x2="21" y2="11"/><polygon points="6,11 8.5,5 15.5,5 18,11"/><polygon points="6,15 11,15 10,18 7,18" fill="currentColor"/><polygon points="13,15 18,15 17,18 14,18" fill="currentColor"/>'
};

/** Retourne une icône vectorielle SVG Art Déco inline (0 emoji OS). */
export function decoIcon(name: DecoIconName, cls = ''): string {
  const c = cls ? `deco-ico ${cls}` : 'deco-ico';
  return `<svg class="${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${PATHS[name]}</svg>`;
}

export function slotIcon(slotId: string): string {
  if (slotId === 'matin') return decoIcon('dawn', 'ico-xs');
  if (slotId === 'aprem') return decoIcon('dusk', 'ico-xs');
  return decoIcon('night', 'ico-xs');
}

export function specialistKindIcon(kind: string): string {
  if (kind === 'plombier') return decoIcon('wrench', 'ico-sm');
  if (kind === 'serrurier') return decoIcon('key', 'ico-sm');
  if (kind === 'detective') return decoIcon('detective', 'ico-sm');
  if (kind === 'electricien') return decoIcon('spark', 'ico-sm');
  return decoIcon('upkeep', 'ico-sm');
}

export function specialistTierIcon(tier: string): string {
  if (tier === 'eco') return decoIcon('clock', 'ico-xs');
  if (tier === 'urgence') return decoIcon('spark', 'ico-xs');
  return decoIcon('agenda', 'ico-xs');
}

