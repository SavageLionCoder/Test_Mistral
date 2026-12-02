import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import type { QuestData } from '../core/types';
import type { Apartment } from '../world/Apartment';
import type { Building } from '../world/Building';

/** Règles de présence / éligibilité au spawn (extraites de QuestSystem, limite 700 lignes). */
export class SpawnRules {
  /** Le voisin est absent plusieurs jours (appartement vacant ou en vacances). */
  static awayForDays(building: Building, residentId: string): boolean {
    if (!residentId) return false;
    const apt = building.apartmentOfResident(residentId);
    if (!apt) return false;
    const status = GameManager.instance.getApartmentStatus(apt.index);
    return status === 'vacant' || status === 'vacation';
  }

  /** Le voisin bloque-t-il une quête maintenant (absent, étage verrouillé, ou au travail sans urgence) ? */
  static blocksSpawnNow(building: Building, residentId: string, urgence: number): boolean {
    if (!residentId) return false;
    const apt = building.apartmentOfResident(residentId);
    if (!apt) return false;
    const status = GameManager.instance.getApartmentStatus(apt.index);
    if (status === 'vacant' || status === 'vacation' || status === 'locked') return true;
    if (status === 'work') return urgence < 2;
    return false;
  }

  /** Un appartement héberge-t-il un résident effectivement installé et présent ? */
  static isAptInhabited(apt: Apartment | null | undefined): boolean {
    if (!apt || !apt.resident) return false;
    const gm = GameManager.instance;
    if (apt.floor !== undefined && !GameRules.isFloorUnlocked(gm.buildingLevel, apt.floor)) return false;
    const status = gm.getApartmentStatus(apt.index);
    return status !== 'locked' && status !== 'vacant' && status !== 'vacation';
  }

  /** Tous les voisins mentionnés par la quête (involves, requiresResidents, voisin du dessus) sont-ils habités ? */
  static involvedResidentsPresent(building: Building, q: QuestData): boolean {
    if (q.maintenance !== undefined) return true;
    const req: string[] = [];
    if (q.involves) req.push(q.involves);
    if (q.requiresResidents) req.push(...q.requiresResidents);
    for (const rid of req) {
      if (!SpawnRules.isAptInhabited(building.apartmentOfResident(rid))) return false;
    }
    if (req.length === 0 && /(au-dessus|du dessus)/i.test(q.title + ' ' + q.description)) {
      const ownerApt = building.apartmentOfResident(q.residentId);
      if (ownerApt) {
        const cols = GameManager.instance.building.columns || 2;
        const above = building.apartments[ownerApt.index + cols];
        if (above && !SpawnRules.isAptInhabited(above)) return false;
      }
    }
    return true;
  }
}
