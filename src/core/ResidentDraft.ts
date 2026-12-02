import { LifeRules } from './LifeRules';
import type { ResidentData } from './types';

export interface DraftResult {
  /** Résidents installés, appartement réassigné dynamiquement. */
  placed: ResidentData[];
  /** Ids du vivier non tiré : futurs candidats à l'emménagement. */
  candidatePoolIds: string[];
}

export interface CandidateCard {
  residentId: string;
  name: string;
  rentPerDay: number;
  scheduleLabel: string;
  occupation?: string;
  synergyNotes: string[];
}

function shuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Casting aléatoire au démarrage (chantier 07) : chaque partie a des voisins
 * et une géographie uniques. Le vivier complet (core + pool) est mélangé,
 * la diversité d'horaires est garantie et les appartements débloqués sont
 * réassignés dynamiquement.
 */
export class ResidentDraft {
  static draftInitialResidents(
    coreResidents: ResidentData[],
    poolResidents: ResidentData[],
    unlockedIndices: number[],
    rng: () => number = Math.random
  ): DraftResult {
    const merged: ResidentData[] = [];
    const seen = new Set<string>();
    for (const r of [...coreResidents, ...poolResidents]) {
      if (!r || seen.has(r.id)) continue;
      seen.add(r.id);
      merged.push(r);
    }
    const slots = shuffle(unlockedIndices, rng);
    let candidates = shuffle(merged, rng);
    // Diversité d'horaires : au moins un foyer/noctambule dès J1 si le vivier en compte.
    const diverse = candidates.find((r) => r.schedule === 'home' || r.schedule === 'night');
    if (diverse && slots.length > 1 && !candidates.slice(0, slots.length).some((r) => r.schedule === 'home' || r.schedule === 'night')) {
      candidates = [diverse, ...candidates.filter((r) => r.id !== diverse.id)];
    }
    const placed = candidates.slice(0, slots.length).map((r, i) => ({ ...r, apartment: slots[i] }));
    const placedIds = new Set(placed.map((r) => r.id));
    return {
      placed,
      candidatePoolIds: merged.filter((r) => !placedIds.has(r.id)).map((r) => r.id)
    };
  }

  /** Dossier de candidature lisible : loyer, rythme, synergie/risque avec l'étage. */
  static candidateCard(res: ResidentData, neighbors: ResidentData[]): CandidateCard {
    const scheduleLabels: Record<string, string> = {
      day: 'Rythme de jour (absent la journée)',
      night: 'Noctambule (absent le soir)',
      home: 'Présent au foyer'
    };
    const notes: string[] = [];
    for (const n of neighbors) {
      const aff = n.affinities?.[res.id] ?? 0;
      if (aff > 0) notes.push('+' + aff + ' affinité avec ' + n.name);
      else if (aff < 0) notes.push('Tension possible avec ' + n.name);
    }
    if (res.schedule === 'night') notes.push('Noctambule : risque de bruit, meilleur loyer');
    if (res.schedule === 'home') notes.push('Souvent présent : réactif pour les doléances');
    if (res.shady) notes.push('Profil peu recommandable');
    return {
      residentId: res.id,
      name: res.name,
      rentPerDay: LifeRules.rentForResident(res, LifeRules.defaultResidentLife()),
      scheduleLabel: scheduleLabels[res.schedule ?? 'home'] ?? 'Rythme variable',
      occupation: res.occupation?.title,
      synergyNotes: notes
    };
  }
}
