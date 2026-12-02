import type { PendingQuest } from '../systems/QuestSystem';

/**
 * Échéances lisibles en heures in-game (chantier 03) :
 * urgence 3 => +6h, urgence 2 => +12h, urgence 1 => +24h après le spawn.
 */
export function deadlineHours(urgence: number): number {
  if (urgence >= 3) return 6;
  if (urgence === 2) return 12;
  return 24;
}

/** Scelle l'échéance d'une doléance à sa création (heure de jeu courante). */
export function assignDeadline(p: PendingQuest, urgence: number, day: number, hour: number): void {
  p.spawnDay = day;
  p.spawnHour = hour;
  const abs = day * 24 + hour + deadlineHours(urgence);
  p.deadlineDay = Math.floor(abs / 24);
  p.deadlineHour = abs % 24;
}

function absHour(day: number, hour: number): number {
  return day * 24 + hour;
}

/** Ratio [0..1] du temps consommé avant l'échéance ; null si l'échéance est inconnue. */
export function criticalityAt(p: PendingQuest, day: number, hour: number): number | null {
  if (p.deadlineDay === undefined || p.deadlineHour === undefined) return null;
  const spawnAbs = absHour(p.spawnDay ?? day, p.spawnHour ?? hour);
  const deadlineAbs = absHour(p.deadlineDay, p.deadlineHour);
  const total = deadlineAbs - spawnAbs;
  if (total <= 0) return 1;
  const ratio = (absHour(day, hour) - spawnAbs) / total;
  return Math.max(0, Math.min(1, ratio));
}

/** L'échéance est franchie dès que (day, hour) >= (deadlineDay, deadlineHour). */
export function isExpired(p: PendingQuest, day: number, hour: number): boolean {
  if (p.deadlineDay === undefined || p.deadlineHour === undefined) return false;
  return absHour(day, hour) >= absHour(p.deadlineDay, p.deadlineHour);
}

/** Badge lisible : « Expire aujourd'hui à 20h » ou « Expire J+1 à 11h » ; null si inconnue. */
export function deadlineLabel(p: PendingQuest, currentDay: number): string | null {
  if (p.deadlineDay === undefined || p.deadlineHour === undefined) return null;
  const h = Math.round(p.deadlineHour);
  if (p.deadlineDay === currentDay) return 'Expire aujourd\u2019hui \u00e0 ' + h + 'h';
  return 'Expire J+' + (p.deadlineDay - currentDay) + ' \u00e0 ' + h + 'h';
}
