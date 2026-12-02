import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { CONFIG } from '../core/GameConfig';
import { LifeRules } from '../core/LifeRules';
import { ScenarioRules } from '../core/ScenarioRules';
import { pairScore } from '../core/AllianceRules';
import { ResidentDraft } from '../core/ResidentDraft';
import type { AreaView, AptView, CandidateOfferView, ImmeubleView, LodgeUpgradeView, SkillView } from './viewModels';
import type { NextLevelInfo } from '../systems/BuildingLevelSystem';
import type { Building } from '../world/Building';
import type { BuildingData, ResidentData, SkillTrackData } from '../core/types';

export interface LodgeUpgradeListDeps {
  gm: GameManager;
  upgradeList: { id: string; name: string; cost: number; effect: string; minLevel: number }[];
}

/** Chantier 08 — vue des équipements de la loge (état installé / achetable). */
export function lodgeUpgradesView(deps: LodgeUpgradeListDeps): LodgeUpgradeView[] {
  const { gm, upgradeList } = deps;
  return upgradeList.map((u) => ({
    id: u.id,
    name: u.name,
    cost: u.cost,
    effect: u.effect,
    minLevel: u.minLevel,
    owned: gm.lodgeUpgrades.includes(u.id),
    affordable: gm.money >= u.cost && gm.buildingLevel >= u.minLevel && !gm.lodgeUpgrades.includes(u.id)
  }));
}

export interface ImmeubleViewDeps {
  gm: GameManager;
  building: Building;
  buildingData: BuildingData;
  skillTracks: SkillTrackData[];
  nextLevel: () => NextLevelInfo | null;
  poolList: ResidentData[];
  upgradeList?: LodgeUpgradeView[];
  /** Chantier 11 — flux net quotidien (loyers - charges - crédit). */
  netFlux?: () => number;
}

/** Chantier 07 — dossiers d'emménagement en attente (cartes de candidats lisibles). */
export function candidateOffersView(gm: GameManager, building: Building, poolList: ResidentData[]): CandidateOfferView[] {
  return Object.entries(gm.pendingCandidates).map(([key, offer]) => {
    const aptIndex = Number(key);
    const apt = building.apartments.find((a) => a.index === aptIndex);
    const vivier = [...(poolList ?? []), ...(gm.allResidents ?? [])];
    const sponsorRes = gm.residents.find((r) => gm.getTrust(r.id) >= 2);
    const cards = offer.ids
      .map((id) => vivier.find((r) => r.id === id))
      .filter((r): r is NonNullable<typeof r> => !!r)
      .map((r, idx) => ({ ...ResidentDraft.candidateCard(r, gm.residents), sponsor: sponsorRes && idx === 0 ? sponsorRes.name : undefined }));
    return {
      aptIndex,
      aptLabel: apt ? building.labelOf(apt) : String(aptIndex),
      deadlineDay: offer.offerDay + 2,
      cards
    };
  });
}

/** Vue complète de l'onglet Immeuble (extraite de main.ts, limite 700 lignes). */
export function immeubleViewOf(deps: ImmeubleViewDeps): ImmeubleView {
  const { gm, building, buildingData, skillTracks } = deps;
  const apartments: AptView[] = building.apartments.map((apt) => {
    const res = apt.resident;
    const status = gm.getApartmentStatus(apt.index);
    const life = res ? gm.getResidentLife(res.id) : null;
    const flags: string[] = [];
    if (life?.infested) flags.push('infesté');
    if (life && life.shadyVisits > 0) flags.push('visites suspectes');
    if (life && life.warnings > 0) flags.push('avert. ×' + life.warnings);
    const cols = buildingData.columns || 2;
    // Chantier 17 — rivaux (alliance <= -1) et risque d'exclusion au prochain conseil.
    const rivals = res
      ? gm.residents.filter((o) => o.id !== res.id && GameRules.baseAffinity(res, o, cols) + pairScore(gm.alliances, res.id, o.id) <= -1).length
      : 0;
    return {
      rivals,
      exclusionRisk: res ? gm.getLiked(res.id) <= 0 : false,
      label: building.labelOf(apt),
      name: res?.name ?? '—',
      status,
      trust: res ? gm.getTrust(res.id) : 0,
      morale: res ? gm.getMorale(res.id) : CONFIG.gaugeStart,
      liked: res ? gm.getLiked(res.id) : CONFIG.gaugeStart,
      hasQuest: !!apt.activeQuest,
      rest: life ? Math.round(life.rest) : undefined,
      job: res?.occupation?.title,
      career: life ? LifeRules.careerLabel(life.career) : undefined,
      flags,
      rentPerDay: res && status !== 'vacant' && status !== 'locked'
        ? Math.max(0, GameRules.rentFor(status, gm.getTrust(res.id), LifeRules.rentForResident(res, life ?? gm.getResidentLife(res.id))) + ScenarioRules.rentDelta(gm.scenarioId))
        : undefined
    };
  });
  const areas: AreaView[] = (gm.building.commonAreas ?? []).map((a) => ({
    id: a.id,
    name: a.name,
    condition: gm.commonAreas[a.id] ?? a.condition
  }));
  const skills: SkillView[] = skillTracks.map((t) => {
    const xp = GameRules.skillXp(gm.skills, t.id);
    const level = GameRules.skillLevel(xp);
    const next = t.levels[level] ?? null;
    return {
      id: t.id,
      name: t.name,
      icon: t.icon,
      level,
      xp,
      nextXp: next ? next.xp : null,
      nextLabel: next ? next.label : null
    };
  });
  return {
    apartments,
    areas,
    skills,
    maintenanceDone: gm.maintenanceDoneToday,
    maintenanceMax: CONFIG.maintenanceMaxPerDay,
    level: gm.buildingLevel,
    levelName: GameRules.levelName(gm.buildingLevel),
    clean: gm.cleanliness,
    cleanMax: GameRules.maxCleanForLevel(gm.buildingLevel),
    floorsUnlocked: GameRules.unlockedFloorCount(gm.buildingLevel, buildingData.floors),
    floorsTotal: buildingData.floors,
    nextLevel: deps.nextLevel(),
    label: gm.life.building.label,
    labelText: LifeRules.labelText(gm.life.building.label),
    security: Math.round(gm.life.building.security),
    avgNoise: Math.round(LifeRules.avgNoise(gm.life.building.noise)),
    candidateOffers: candidateOffersView(gm, building, deps.poolList),
    lodgeUpgrades: deps.upgradeList,
    blocPill: (() => {
      const size = GameRules.biggestBloc(gm.residents, gm.alliances, buildingData.columns || 2);
      return size >= 3 ? 'Bloc soudé : ' + size + ' voisins (+' + (size - 1) * 6 + ' % vote)' : undefined;
    })(),
    netFlux: deps.netFlux?.()
  };
}
