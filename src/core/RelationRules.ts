import type { QuestChoice, QuestData, ResidentData } from './types';

export interface ResolvedRelationDelta {
  residentId: string;
  name: string;
  trust: number;
  liked: number;
}

export interface CallerAptInfo {
  floor: number;
  resident: ResidentData | null;
  columns?: number;
}

function floorOfResident(r: ResidentData, columns: number): number {
  return Math.floor((r.apartment ?? 0) / Math.max(1, columns));
}

function push(map: Map<string, ResolvedRelationDelta>, residents: ResidentData[], id: string, trust: number, liked: number): void {
  if (trust === 0 && liked === 0) return;
  const r = residents.find((x) => x.id === id);
  if (!r) return;
  const cur = map.get(id) ?? { residentId: id, name: r.name, trust: 0, liked: 0 };
  cur.trust += trust;
  cur.liked += liked;
  map.set(id, cur);
}

/**
 * Dilemmes diplomatiques (chantier 01) — règles pures :
 * résout les impacts relationnels d'un choix, explicitement (`choice.relations`)
 * ou par fallback pour les disputes existantes (`q.involves`).
 */
export class RelationRules {
  static resolveChoiceRelations(
    q: QuestData,
    choice: QuestChoice,
    residents: ResidentData[],
    callerApt: CallerAptInfo | null
  ): ResolvedRelationDelta[] {
    const map = new Map<string, ResolvedRelationDelta>();
    const columns = callerApt?.columns ?? 2;
    if (choice.relations?.length) {
      for (const rel of choice.relations) {
        const trust = rel.trust ?? 0;
        const liked = rel.liked ?? 0;
        if (rel.target === 'caller') push(map, residents, q.residentId, trust, liked);
        else if (rel.target === 'involves' && q.involves) push(map, residents, q.involves, trust, liked);
        else if (rel.target === 'floor') {
          for (const r of residents) {
            if (callerApt && floorOfResident(r, columns) === callerApt.floor) push(map, residents, r.id, trust, liked);
          }
        } else if (rel.target === 'all') {
          for (const r of residents) push(map, residents, r.id, trust, liked);
        }
      }
      return [...map.values()];
    }
    if (!q.involves) return [];
    // Fallback dispute : arbitrages triangulaires lisibles (Temps / Argent / Diplomatie).
    const hours = choice.hours ?? 0;
    if (choice.reputation < 0) {
      push(map, residents, q.residentId, -1, -5);
      push(map, residents, q.involves, 0, 2);
    } else if (hours >= 2 || choice.money < 0) {
      push(map, residents, q.residentId, 1, 3);
      push(map, residents, q.involves, 1, 3);
    } else {
      push(map, residents, q.residentId, 1, 4);
      push(map, residents, q.involves, -1, -4);
    }
    return [...map.values()];
  }

  /** Libellé court d'un delta résolu, pour les pastilles de la fiche. */
  static pillLabel(d: ResolvedRelationDelta): string {
    const parts: string[] = [];
    if (d.trust !== 0) parts.push((d.trust > 0 ? '+' : '') + d.trust + ' confiance');
    if (d.liked !== 0) parts.push((d.liked > 0 ? '+' : '') + d.liked + ' aimé');
    return d.name + (parts.length ? ' ' + parts.join(', ') : '');
  }
}
