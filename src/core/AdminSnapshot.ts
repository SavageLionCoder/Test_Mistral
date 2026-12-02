import { CONFIG } from './GameConfig';
import { GameRules } from './GameRules';
import { LifeRules } from './LifeRules';
import type { GameManager } from './GameManager';
import type {
  ApartmentSave,
  CouncilSave,
  LifeSave,
  ScheduledEntry,
  SaveData,
  SpecialistSave,
  XpTrack
} from './types';

/**
 * Snapshot admin : état aplati de la partie (live via GameManager, ou relu d'une
 * sauvegarde au titre), consommé par AdminStats pour construire le modèle du panneau.
 */

/** État aplati de la partie (live via GameManager, ou relu d'une sauvegarde au titre). */
export interface AdminSnapshot {
  money: number;
  reputation: number;
  day: number;
  questsResolved: number;
  investigationsResolved: number;
  commonAreas: Record<string, number>;
  trust: Record<string, number>;
  /** moral de chaque voisin (0-100, défaut CONFIG.gaugeStart) */
  morale: Record<string, number>;
  /** amitié des autres voisins envers lui (0-100) : à 0, exclusion votée au conseil */
  liked: Record<string, number>;
  council: CouncilSave;
  clues: string[];
  skills: Record<XpTrack, number>;
  loan: { remaining: number; perDay: number } | null;
  apartments: Record<string, ApartmentSave>;
  contractOffered: string[];
  contractActive: { id: string; weekStart: number; progress: number } | null;
  alliances: Record<string, number>;
  specialists: SpecialistSave[];
  questSpawnedOn: Record<string, number>;
  arcsStarted: string[];
  arcToday: Record<string, number>;
  maintenanceDoneToday: number;
  freeSkillUsedDay: number;
  buildingLevel: number;
  cleanliness: number;
  schedule: ScheduledEntry[];
  /** état du simulateur de vie (lifesim), si présent */
  life?: LifeSave;
  best: number;
  speed: number;
  gameOver: boolean;
  paused: boolean;
}

/** Snapshot depuis l'état live du gestionnaire (partie en cours / pause). */
export function snapshotFromManager(gm: GameManager, best: number): AdminSnapshot {
  return {
    money: gm.money,
    reputation: gm.reputation,
    day: gm.day,
    questsResolved: gm.questsResolved,
    investigationsResolved: gm.investigationsResolved,
    commonAreas: { ...gm.commonAreas },
    trust: { ...gm.trust },
    morale: { ...gm.morale },
    liked: { ...gm.liked },
    council: { ...gm.council, owned: [...gm.council.owned] },
    clues: [...gm.clues],
    skills: { ...gm.skills },
    loan: gm.loan ? { ...gm.loan } : null,
    apartments: { ...gm.apartments },
    contractOffered: [...gm.contract.offered],
    contractActive: gm.contract.active ? { ...gm.contract.active } : null,
    alliances: { ...gm.alliances },
    specialists: gm.specialists.map((s) => ({ ...s })),
    questSpawnedOn: { ...gm.questSpawnedOn },
    arcsStarted: [...gm.arcsStarted],
    arcToday: { ...gm.arcToday },
    maintenanceDoneToday: gm.maintenanceDoneToday,
    freeSkillUsedDay: gm.freeSkillUsedDay,
    buildingLevel: gm.buildingLevel,
    cleanliness: gm.cleanliness,
    schedule: gm.schedule.map((e) => ({ ...e })),
    life: {
      residents: Object.fromEntries(Object.entries(gm.life.residents).map(([k, v]) => [k, { ...v }])),
      building: { ...gm.life.building, noise: { ...gm.life.building.noise } }
    },
    best,
    speed: gm.speed,
    gameOver: gm.gameOver,
    paused: gm.paused
  };
}

/** Snapshot depuis une sauvegarde (écran titre) ; valeurs par défaut si aucune save. */
export function snapshotFromSave(save: SaveData | null, best: number): AdminSnapshot {
  const day = save?.day ?? 1;
  const buildingLevel = save?.buildingLevel ?? GameRules.migratedLevel(save?.apartments ?? {}, 2);
  return {
    money: save?.money ?? CONFIG.startMoney,
    reputation: save?.reputation ?? CONFIG.startReputation,
    day,
    questsResolved: save?.questsResolved ?? 0,
    investigationsResolved: 0,
    commonAreas: save?.commonAreas ? { ...save.commonAreas } : {},
    trust: save?.trust ? { ...save.trust } : {},
    morale: save?.morale ? { ...save.morale } : {},
    liked: save?.liked ? { ...save.liked } : {},
    council: save?.council
      ? {
          lastMeetingDay: save.council.lastMeetingDay ?? 0,
          owned: [...(save.council.owned ?? [])],
          meetingsHeld: save.council.meetingsHeld ?? 0
        }
      : { lastMeetingDay: 0, owned: [], meetingsHeld: 0 },
    clues: save?.clues ? [...save.clues] : [],
    skills: save?.skills
      ? { bricolage: save.skills.bricolage ?? 0, mediation: save.skills.mediation ?? 0, enquete: save.skills.enquete ?? 0 }
      : { bricolage: 0, mediation: 0, enquete: 0 },
    loan: save?.loan ?? null,
    apartments: save?.apartments ? { ...save.apartments } : {},
    contractOffered: save?.contract ? [...(save.contract.offered ?? [])] : [],
    contractActive: save?.contract?.active ? { ...save.contract.active } : null,
    alliances: save?.alliances ? { ...save.alliances } : {},
    specialists: save?.specialists ? save.specialists.map((s) => ({ ...s })) : [],
    questSpawnedOn: save?.questSpawnedOn ? { ...save.questSpawnedOn } : {},
    arcsStarted: save?.arcsStarted ? [...save.arcsStarted] : [],
    arcToday: save?.arcToday ? { ...save.arcToday } : {},
    maintenanceDoneToday: save?.maintenanceDay === day ? save?.maintenanceDoneToday ?? 0 : 0,
    freeSkillUsedDay: save?.freeSkillUsedDay ?? 0,
    buildingLevel,
    cleanliness: GameRules.clampClean(save?.cleanliness ?? CONFIG.cleanlinessStart, buildingLevel),
    schedule: save?.schedule ? save.schedule.map((e) => ({ ...e })) : [],
    life: save?.life
      ? {
          residents: Object.fromEntries(Object.entries(save.life.residents ?? {}).map(([k, v]) => [k, { ...v }])),
          building: { ...LifeRules.defaultBuildingLife(), ...save.life.building, noise: { ...(save.life.building?.noise ?? {}) } }
        }
      : { residents: {}, building: LifeRules.defaultBuildingLife() },
    best,
    speed: 1,
    gameOver: false,
    paused: false
  };
}
