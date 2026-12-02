import type { NeighborAptLike } from '../world/neighbors';
import { neighborOf, occupiedCount } from '../world/neighbors';
import type { GameManager } from './GameManager';
import type { QuestData, ResidentData } from './types';

/** Chantier 12 \u2014 moteur d'interpolation & ciblage dynamique des qu\u00eates. */

type Relation = 'above' | 'below' | 'sameFloor';

/**
 * R\u00e9sout le voisin impliqu\u00e9 par `q.involvesQuery` parmi les r\u00e9sidents r\u00e9ellement pr\u00e9sents.
 * Les parties 2..5 d'un arc r\u00e9utilisent `gm.arcTargets[q.chain]` pour garder le m\u00eame antagoniste.
 */
export function resolveTarget(
  q: QuestData,
  callerApt: NeighborAptLike,
  apartments: NeighborAptLike[],
  gm: GameManager
): ResidentData | null {
  const unavailable = unavailableResidentIds(gm);
  const pickFrom = (candidates: NeighborAptLike[]): ResidentData | null => {
    const free = candidates.filter((a) => a.resident && !unavailable.has(a.resident.id));
    return free.length ? (free[Math.floor(Math.random() * free.length)].resident as ResidentData) : null;
  };
  if (q.chain && (q.part ?? 1) > 1) {
    const kept = gm.arcTargets[q.chain];
    if (kept) {
      const apt = apartments.find((a) => a.resident?.id === kept);
      if (apt?.resident && !unavailable.has(kept)) return apt.resident;
      const resident = gm.residents.find((r) => r.id === kept);
      if (resident) return resident;
    }
  }
  const relation = q.involvesQuery as Relation | undefined;
  if (relation === 'above' || relation === 'below' || relation === 'sameFloor') {
    const apt = neighborOf(callerApt, apartments, relation, unavailable);
    const target = apt?.resident ?? null;
    if (target && q.chain) gm.arcTargets[q.chain] = target.id;
    return target;
  }
  if (q.involvesQuery === 'anyOther' || q.involvesQuery === 'rival' || q.involvesQuery === 'ally' || q.involvesQuery === 'night' || q.involvesQuery === 'noisy') {
    const others = apartments.filter((a) => a.resident && a.resident.id !== callerApt.resident?.id);
    const filtered = filterByQuery(others, q.involvesQuery, gm);
    const target = pickFrom(filtered.length ? filtered : others);
    if (target && q.chain) gm.arcTargets[q.chain] = target.id;
    return target;
  }
  if (q.involves) {
    const apt = apartments.find((a) => a.resident?.id === q.involves);
    return apt?.resident && !unavailable.has(apt.resident.id) ? apt.resident : null;
  }
  return null;
}

function filterByQuery(aparts: NeighborAptLike[], query: string, gm: GameManager): NeighborAptLike[] {
  if (query === 'night') return aparts.filter((a) => a.resident?.schedule === 'night');
  if (query === 'noisy') return aparts.filter((a) => (gm.life?.building?.noise?.[a.resident?.id ?? ''] ?? 0) > 0);
  if (query === 'rival') return aparts.filter((a) => a.resident && (gm.getLiked(a.resident.id) ?? 0) < 30);
  if (query === 'ally') return aparts.filter((a) => a.resident && (gm.getLiked(a.resident.id) ?? 0) >= 60);
  return aparts;
}

function unavailableResidentIds(gm: GameManager): Set<string> {
  const ids = new Set<string>();
  for (const r of gm.residents) {
    const status = gm.getApartmentStatus(r.apartment);
    if (status === 'vacation' || status === 'vacant' || status === 'locked') ids.add(r.id);
  }
  return ids;
}

export interface InterpolateCtx {
  caller: ResidentData;
  callerLabel: string;
  target: ResidentData | null;
  targetLabel: string;
  callerFloor?: number;
  targetFloor?: number;
  above?: ResidentData | null;
  below?: ResidentData | null;
  sameFloor?: ResidentData | null;
}

function tpl(text: string, ctx: InterpolateCtx): string {
  const rep: Record<string, string> = {
    caller: ctx.caller.name,
    callerApt: ctx.callerLabel,
    callerFloor: String(ctx.callerFloor ?? ''),
    target: ctx.target?.name ?? 'un voisin',
    targetApt: ctx.targetLabel || '\u2014',
    targetFloor: String(ctx.targetFloor ?? ''),
    above: ctx.above?.name ?? 'un voisin',
    below: ctx.below?.name ?? 'un voisin',
    sameFloor: ctx.sameFloor?.name ?? 'un voisin'
  };
  return text.replace(/\{(caller|callerApt|callerFloor|target|targetApt|targetFloor|above|below|sameFloor)\}/g, (_, k: string) => rep[k]);
}

/** Remplace les jetons {caller}/{target}/{callerApt}\u2026 dans titre, description et choix ; renseigne `involves` = cible. */
export function interpolateQuest(q: QuestData, ctx: InterpolateCtx): QuestData {
  const out: QuestData = {
    ...q,
    title: tpl(q.title, ctx),
    description: tpl(q.description, ctx),
    choices: q.choices.map((c) => ({ ...c, label: tpl(c.label, ctx), result: tpl(c.result, ctx) }))
  };
  if (ctx.target) out.involves = ctx.target.id;
  return out;
}

/** Chantier 12 \u2014 nombre d'occupants (expos\u00e9 pour QuestFilter). */
export function questOccupiedCount(apartments: NeighborAptLike[], gm: GameManager): number {
  return occupiedCount(apartments, unavailableResidentIds(gm));
}
