import type { NeighborAptLike } from '../world/neighbors';
import { floorPosition, neighborOf } from '../world/neighbors';
import { resolveTarget } from './QuestText';
import type { GameManager } from './GameManager';
import type { DayPhase } from './TimeSystem';
import type { QuestData, QuestRequires } from './types';

/** Chantier 12 — filtrage unifié & anti-répétition du tirage de quêtes. */

export interface FilterCtx {
  gm: GameManager;
  apartments: NeighborAptLike[];
  buildingLevel: number;
  unlockedFloors: number;
  phase: DayPhase;
  raining?: boolean;
  callerApt?: NeighborAptLike;
}

function requiresPhaseOk(req: QuestRequires, phase: DayPhase): boolean {
  if (!req.phase) return true;
  const list = Array.isArray(req.phase) ? req.phase : [req.phase];
  return list.includes(phase);
}

function requiresLifeOk(req: QuestRequires, gm: GameManager, residentId: string): boolean {
  if (!req.lifeState) return true;
  const life = gm.getResidentLife(residentId);
  const morale = gm.getMorale(residentId);
  switch (req.lifeState) {
    case 'unemployed': return life.career <= -2;
    case 'tired': return life.rest < 40;
    case 'lowMorale': return morale < 35;
    case 'highMorale': return morale >= 65;
    default: return true;
  }
}

/** Évalue tous les champs de `q.requires` + la résolvabilité de `q.involvesQuery`. */
export function isEligible(q: QuestData, ctx: FilterCtx): boolean {
  const req = q.requires ?? {};
  const gm = ctx.gm;
  if (req.minLevel !== undefined && ctx.buildingLevel < req.minLevel) return false;
  if (req.maxLevel !== undefined && ctx.buildingLevel > req.maxLevel) return false;
  if (req.raining !== undefined && !!ctx.raining !== req.raining) return false;
  if (!requiresPhaseOk(req, ctx.phase)) return false;
  const callerApt = ctx.callerApt ?? ctx.apartments.find((a) => a.resident?.id === q.residentId);
  if (callerApt) {
    if (req.floorPosition && floorPosition(callerApt, ctx.unlockedFloors ?? 4) !== req.floorPosition) return false;
    const unavailable = new Set<string>();
    if (req.hasAbove !== undefined && !!neighborOf(callerApt, ctx.apartments, 'above', unavailable) !== req.hasAbove) return false;
    if (req.hasBelow !== undefined && !!neighborOf(callerApt, ctx.apartments, 'below', unavailable) !== req.hasBelow) return false;
  }
  if (req.minOccupied !== undefined && ctx.apartments.filter((a) => a.resident).length < req.minOccupied) return false;
  if (q.residentId && q.residentId !== '*') {
    const resident =
      gm.residents.find((r) => r.id === q.residentId) ??
      ctx.apartments.find((a) => a.resident?.id === q.residentId)?.resident ?? null;
    if (!resident) return false;
    if (req.occupationKind && resident.occupation?.kind !== req.occupationKind) return false;
    if (req.schedule && resident.schedule !== req.schedule) return false;
    if (req.wealth && resident.wealth !== req.wealth) return false;
    if (req.minTrust !== undefined && gm.getTrust(q.residentId) < req.minTrust) return false;
    if (!requiresLifeOk(req, gm, q.residentId)) return false;
  }
  if (q.involvesQuery && callerApt) {
    if (!resolveTarget(q, callerApt, ctx.apartments, gm)) return false;
  }
  return true;
}

/**
 * Poids de tirage : 0 si la catégorie a déjà été tirée aujourd'hui (sauf si toutes le sont — fallback géré par l'appelant),
 * poids / 4 si la quête a déjà été vue récemment (priorité forte aux quêtes inédites).
 */
export function weightFor(q: QuestData, spawnedOn: Record<string, number>, categoriesToday: ReadonlySet<string>): number {
  if (q.category && categoriesToday.has(q.category)) return 0;
  return spawnedOn[q.id] !== undefined ? 0.25 : 1;
}
