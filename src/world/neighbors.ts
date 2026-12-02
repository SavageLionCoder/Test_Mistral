import type { ResidentData } from '../core/types';

/** Chantier 12 \u2014 g\u00e9om\u00e9trie du voisinage, pure et testable (d\u00e9l\u00e9gu\u00e9e par Building.neighborOf). */

export type NeighborRelation = 'above' | 'below' | 'sameFloor';

export interface NeighborAptLike {
  floor: number;
  column: number;
  index: number;
  resident: ResidentData | null;
}

/** Appartement voisin occup\u00e9 (au-dessus / en dessous / m\u00eame palier) ; `unavailable` exclut les r\u00e9sidents absents (vacances, indisponibles). */
export function neighborOf(
  apt: NeighborAptLike,
  apartments: NeighborAptLike[],
  relation: NeighborRelation,
  unavailable: ReadonlySet<string> = new Set()
): NeighborAptLike | null {
  const occupied = (a: NeighborAptLike): boolean =>
    !!a.resident && a.resident.id !== apt.resident?.id && !unavailable.has(a.resident.id);
  if (relation === 'above') {
    return apartments.find((a) => a.floor === apt.floor + 1 && a.column === apt.column && occupied(a)) ?? null;
  }
  if (relation === 'below') {
    return apartments.find((a) => a.floor === apt.floor - 1 && a.column === apt.column && occupied(a)) ?? null;
  }
  return apartments.find((a) => a.floor === apt.floor && a.index !== apt.index && occupied(a)) ?? null;
}

/** Position d'\u00e9tage relative aux \u00e9tages d\u00e9bloqu\u00e9s (0 = rez-de-chauss\u00e9e). */
export function floorPosition(apt: { floor: number }, unlockedFloors: number): 'ground' | 'top' | 'middle' {
  const max = Math.max(1, unlockedFloors ?? 1) - 1;
  if (apt.floor <= 0) return 'ground';
  if (apt.floor >= max) return 'top';
  return 'middle';
}

/** Nombre d'appartements occup\u00e9s (r\u00e9sident pr\u00e9sent, hors exclusions). */
export function occupiedCount(apartments: NeighborAptLike[], unavailable: ReadonlySet<string> = new Set()): number {
  return apartments.filter((a) => !!a.resident && !unavailable.has(a.resident.id)).length;
}
