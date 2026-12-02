import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { LifeRules } from '../core/LifeRules';
import { ScenarioRules } from '../core/ScenarioRules';
import { StandingRules } from '../core/StandingRules';
import { isEligible, weightFor, type FilterCtx } from '../core/QuestFilter';
import { interpolateQuest, resolveTarget, type InterpolateCtx } from '../core/QuestText';
import type { NeighborAptLike } from '../world/neighbors';
import type { Building } from '../world/Building';
import type { DayPhase } from '../core/TimeSystem';
import type { QuestData } from '../core/types';

/** Chantier 12 — branchement du moteur dynamique (filtrage, pondération, interpolation) sur le tirage de quêtes. */

export function buildFilterCtx(building: Building, phase: DayPhase, gm: GameManager): FilterCtx {
  const floors = gm.building?.floors ?? 4;
  return {
    gm,
    apartments: building.apartments as unknown as NeighborAptLike[],
    buildingLevel: gm.buildingLevel,
    unlockedFloors: GameRules.unlockedFloorCount(gm.buildingLevel, floors),
    phase,
    raining: gm.rainToday
  };
}

/** Chantier 12 — éligibilité + disponibilité du résident source ('*' : n'importe quel voisin disponible). */
export function residentPickOk(
  q: QuestData,
  ctx: FilterCtx,
  isAvailable: (id: string, urgence: number) => boolean,
  anyAvailable: () => boolean
): boolean {
  if (!q.residentId) return isEligible(q, ctx);
  if (q.residentId === '*') return anyAvailable() && isEligible(q, ctx);
  return isAvailable(q.residentId, q.urgence ?? 1) && isEligible(q, ctx);
}

/** Cat\u00e9gories d\u00e9j\u00e0 tir\u00e9es aujourd'hui (anti-r\u00e9p\u00e9tition). */
export function categoriesToday(gm: GameManager, byId: (id: string) => QuestData | undefined): Set<string> {
  const cats = new Set<string>();
  for (const [id, day] of Object.entries(gm.questSpawnedOn)) {
    if (day !== gm.day) continue;
    const cat = byId(id)?.category;
    if (cat) cats.add(cat);
  }
  return cats;
}

/** Poids final d'une quête : poids de vie × conflits scénario × filtre unifié (catégorie/inédit). */
export function spawnWeightFor(q: QuestData, gm: GameManager, phase: DayPhase, catsToday: ReadonlySet<string>, fallback: boolean): number {
  const ctx = { phase, avgNoise: LifeRules.avgNoise(gm.life.building.noise), label: gm.life.building.label };
  const unified = fallback && q.category && catsToday.has(q.category) ? 0.25 : weightFor(q, gm.questSpawnedOn, catsToday);
  // Chantier 18 — fragilité aux intempéries : pannes météo doublées si les communes se dégradent.
  const rain = q.requires?.raining ? StandingRules.rainFactor(avgCommonAreas(gm), gm.rainToday) : 1;
  return LifeRules.spawnWeight(q, ctx) * (q.involves ? ScenarioRules.conflictMultiplier(gm.scenarioId) : 1) * unified * rain;
}

/** Interpole une quête au spawn (jetons + cible dynamique + arcTargets) ; retourne la copie affichable. */
export function interpolateForSpawn(q: QuestData, apt: { resident: { id: string; name: string } | null; floor: number; column: number }, building: Building, gm: GameManager): QuestData {
  const caller = apt.resident;
  const hasTokens = q.title.includes('{') || q.description.includes('{') || q.choices.some((c) => c.label.includes('{') || c.result.includes('{'));
  if (!q.involvesQuery && !hasTokens) return q;
  const apartments = building.apartments as unknown as NeighborAptLike[];
  const target = q.involvesQuery ? resolveTarget(q, apt as unknown as NeighborAptLike, apartments, gm) : null;
  const targetApt = target ? building.apartmentOfResident(target.id) : null;
  const ctx: InterpolateCtx = {
    caller: caller as never,
    callerLabel: GameRules.apartmentLabel(apt.floor, apt.column),
    target,
    targetLabel: targetApt ? GameRules.apartmentLabel(targetApt.floor, targetApt.column) : '',
    callerFloor: apt.floor + 1,
    targetFloor: targetApt ? targetApt.floor + 1 : undefined
  };
  return interpolateQuest(q, ctx);
}

function avgCommonAreas(gm: GameManager): number {
  const vals = Object.values(gm.commonAreas);
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 100;
}
