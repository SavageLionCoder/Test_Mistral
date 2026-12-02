import { CONFIG } from './GameConfig';
import { TimeSystem, type DayPhase } from './TimeSystem';
import type {
  ApartmentSave,
  ApartmentStatus,
  BuildingTier,
  CouncilProposalData,
  MaintenanceTaskData,
  PlanningGrid,
  PlanningSlotDef,
  PlanningSlotId,
  QuestChoice,
  QuestData,
  ResidentData,
  Schedule,
  ScheduledEntry,
  SpecialistSave,
  SpecialistTier,
  WorkElement,
  XpTrack
} from './types';

export class GameRules {
  static clamp(v: number): number {
    if (v < 0) return 0;
    if (v > 100) return 100;
    return v;
  }

  static clampTrust(v: number): number {
    if (v < -2) return -2;
    if (v > 3) return 3;
    return v;
  }

  static trustLabel(trust: number): string {
    if (trust >= 3) return 'Allié fidèle';
    if (trust === 2) return 'Très satisfait';
    if (trust === 1) return 'Reconnaissant';
    if (trust === -1) return 'Contrarié';
    if (trust <= -2) return 'Hostile';
    return 'Voisin';
  }

  /** Libellé du moral d'un voisin (0-100). */
  static moraleLabel(v: number): string {
    if (v >= 70) return 'Heureux';
    if (v >= 40) return 'Stable';
    if (v >= 20) return 'Fragile';
    return 'Au fond du gouffre';
  }

  /** Libellé de l'amitié des autres voisins envers lui (0-100). */
  static likedLabel(v: number): string {
    if (v >= 70) return 'Adoré de tous';
    if (v >= 40) return 'Apprécié';
    if (v >= 20) return 'En froid';
    return 'Détesté';
  }

  /** Baseline sociale (0-100) : somme des affinités (profils + alliances) pondérée par CONFIG.likedAffinityFactor. */
  static socialBaseline(resident: ResidentData, others: ResidentData[], alliances: Record<string, number>, columns: number): number {
    let sum = 0;
    for (const o of others) {
      sum += GameRules.baseAffinity(resident, o, columns) + (alliances[GameRules.pairKey(resident.id, o.id)] ?? 0);
    }
    return GameRules.clamp(CONFIG.gaugeStart + Math.round(sum * CONFIG.likedAffinityFactor));
  }

  /** Dérive quotidienne de la jauge "aimé" vers sa baseline sociale (au plus `drift` en absolu). */
  static socialDriftDelta(current: number, baseline: number, drift = CONFIG.likedDriftPerDay): number {
    const diff = baseline - current;
    if (diff === 0) return 0;
    return Math.sign(diff) * Math.min(drift, Math.abs(diff));
  }

  static buildingTier(reputation: number, day: number, questsResolved: number): BuildingTier {
    if (reputation < 25) return 0;
    if (reputation >= 80 || (reputation >= 65 && (day >= 5 || questsResolved >= 12))) return 3;
    if (reputation >= 62 || (reputation >= 45 && (day >= 3 || questsResolved >= 5))) return 2;
    return 1;
  }

  static isGameOver(money: number, reputation: number): boolean {
    return money <= 0 || reputation <= 0;
  }

  /** Libellé d'appartement façon immeuble : étage + lettre de colonne (2A, 2B...). */
  static apartmentLabel(floor: number, column: number): string {
    return floor + String.fromCharCode(65 + column);
  }

  static applyDeltas(
    money: number,
    reputation: number,
    dm: number,
    dr: number
  ): { money: number; reputation: number } {
    return {
      money: GameRules.clamp(money + dm),
      reputation: GameRules.clamp(reputation + dr)
    };
  }

  static questById(quests: QuestData[], id: string): QuestData | undefined {
    return quests.find((q) => q.id === id);
  }

  static poolQuests(quests: QuestData[]): QuestData[] {
    return quests.filter((q) => !q.chain || q.part === 1);
  }

  /** Intervalle de spawn selon la phase : la nuit, les quêtes arrivent moins souvent. */
  static questIntervalForPhase(
    phase: DayPhase,
    base = CONFIG.questInterval,
    nightMult = CONFIG.nightQuestIntervalMultiplier
  ): number {
    return phase === 'night' ? base * nightMult : base;
  }

  /** Délai jusqu'à la prochaine tentative de spawn : tiré au hasard entre 50 % et 150 % du
   *  créneau « réparti sur la journée » (durée du jour / taille max de la file, doublé la nuit),
   *  pour étaler les apparitions de quêtes sur toute la journée au lieu du début de journée. */
  static questNextDelay(phase: DayPhase, rand = Math.random()): number {
    const slot = Math.max(
      GameRules.questIntervalForPhase(phase),
      (CONFIG.dayDuration / CONFIG.maxQueue) * (phase === 'night' ? CONFIG.nightQuestIntervalMultiplier : 1)
    );
    return slot * (0.5 + rand);
  }

  /** Quête taguée `when` : ne sort que dans sa phase (day = aube/jour, night = crépuscule/nuit). */
  static questAllowedInPhase(q: Pick<QuestData, 'when'>, phase: DayPhase): boolean {
    if (!q.when) return true;
    if (q.when === 'day') return phase === 'dawn' || phase === 'day';
    return phase === 'dusk' || phase === 'night';
  }

  static isCouncilDay(day: number, interval = CONFIG.councilInterval): boolean {
    return day > 0 && day % interval === 0;
  }

  static nextCouncilDay(day: number, interval = CONFIG.councilInterval): number {
    return (Math.floor(day / interval) + 1) * interval;
  }

  static councilAcceptChance(reputation: number, avgTrust: number): number {
    const p = 0.3 + reputation / 250 + avgTrust * 0.12;
    return Math.max(0.05, Math.min(0.95, p));
  }

  /** Vote du conseil avec bonus de bloc : plus le plus grand bloc uni est gros, plus il pèse. */
  static councilVoteChance(reputation: number, avgTrust: number, blocBonus: number): number {
    const p = 0.3 + reputation / 250 + avgTrust * 0.12 + blocBonus * 0.06;
    return Math.max(0.05, Math.min(0.95, p));
  }

  static councilDailyIncome(proposals: CouncilProposalData[], owned: string[]): number {
    return proposals.reduce((sum, p) => (owned.includes(p.id) ? sum + p.moneyPerDay : sum), 0);
  }

  /** Niveau actuel de chaque élément de travaux (niveau max adopté), 0 si aucun. */
  static workLevels(proposals: CouncilProposalData[], owned: string[]): Record<WorkElement, number> {
    const levels: Record<WorkElement, number> = { escalier: 0, lumieres: 0, toit: 0, isolation: 0 };
    for (const p of proposals) {
      if (p.work && owned.includes(p.id)) {
        levels[p.work.element] = Math.max(levels[p.work.element], p.work.level);
      }
    }
    return levels;
  }

  /** Un travail de niveau n n'est proposable que si le niveau n-1 du même élément est déjà adopté. */
  static canProposeWork(proposals: CouncilProposalData[], owned: string[], id: string): boolean {
    const p = proposals.find((x) => x.id === id);
    if (!p?.work || p.work.level <= 1) return true;
    return proposals.some(
      (x) => x.work && x.work.element === p.work!.element && x.work.level === p.work!.level - 1 && owned.includes(x.id)
    );
  }

  static escalationFactor(calmRules: number): number {
    return Math.max(0.4, 1 - 0.2 * calmRules);
  }

  static medal(days: number): string {
    if (days >= 10) return '🥇';
    if (days >= 5) return '🥈';
    if (days >= 3) return '🥉';
    return '🎟️';
  }

  // ----- urgence, reporter, cascades -----

  /** Coût d'action d'une quête (champ ap, base des remises bricolage) : champ ap, sinon urgence, sinon 1. */
  static questApCost(q: QuestData): number {
    return q.ap ?? q.urgence ?? 1;
  }

  /** Peut-on reporter une quête au lendemain ? Il faut que le voisin nous fasse confiance. */
  static canPostpone(trust: number): boolean {
    return trust >= CONFIG.postponeTrustMin;
  }

  /** Un voisin de confiance (>= pardonTrustMin) pardonne une escalade : pas de perte de confiance. */
  static pardonneEscalade(trust: number): boolean {
    return trust >= CONFIG.pardonTrustMin;
  }

  static cascadeTarget(quests: QuestData[], q: QuestData): QuestData | undefined {
    return q.cascade ? GameRules.questById(quests, q.cascade) : undefined;
  }

  /** Coût d'une réponse (choix de quête / accusation, base des remises bricolage) : 2 si positif pour tous, 1 si mixte, 0 si purement négatif ou neutre. */
  static choiceApCost(c: Pick<QuestChoice, 'money' | 'reputation'>): number {
    const pos = (c.money > 0 ? 1 : 0) + (c.reputation > 0 ? 1 : 0);
    const neg = (c.money < 0 ? 1 : 0) + (c.reputation < 0 ? 1 : 0);
    if (neg === 0 && pos > 0) return 2;
    if (pos > 0 && neg > 0) return 1;
    return 0;
  }

  /** La quête a-t-elle déjà été sortie aujourd'hui ? */
  static questSpawnedOnDay(spawnedOn: Record<string, number>, questId: string, day: number): boolean {
    return spawnedOn[questId] === day;
  }

  /** L'arc a-t-il déjà été lancé ? (les arcs sont uniques) */
  static chainStarted(chain: string | undefined, arcsStarted: string[]): boolean {
    return !!chain && arcsStarted.includes(chain);
  }

  /** Nombre de quêtes de l'arc déjà sorties aujourd'hui. */
  static arcSpawnsToday(chain: string | undefined, arcToday: Record<string, number>): number {
    return chain ? arcToday[chain] ?? 0 : 0;
  }

  /** Quête du pool éligible aujourd'hui : pas déjà sortie, arc pas encore lancé, quota d'arc non atteint. */
  static canSpawnPoolQuest(
    q: Pick<QuestData, 'id' | 'chain'>,
    ctx: { day: number; spawnedOn: Record<string, number>; arcsStarted: string[]; arcToday: Record<string, number>; maxArcPerDay: number }
  ): boolean {
    if (GameRules.questSpawnedOnDay(ctx.spawnedOn, q.id, ctx.day)) return false;
    if (GameRules.chainStarted(q.chain, ctx.arcsStarted)) return false;
    if (GameRules.arcSpawnsToday(q.chain, ctx.arcToday) >= ctx.maxArcPerDay) return false;
    return true;
  }

  /** Suite d'arc (follow-up) éligible aujourd'hui : pas déjà sortie, quota d'arc non atteint (l'arc est déjà lancé). */
  static canSpawnFollowup(
    q: Pick<QuestData, 'id' | 'chain'>,
    ctx: { day: number; spawnedOn: Record<string, number>; arcToday: Record<string, number>; maxArcPerDay: number }
  ): boolean {
    if (GameRules.questSpawnedOnDay(ctx.spawnedOn, q.id, ctx.day)) return false;
    if (GameRules.arcSpawnsToday(q.chain, ctx.arcToday) >= ctx.maxArcPerDay) return false;
    return true;
  }

  // ----- V1 : occupancy -----

  static statusForSchedule(schedule: Schedule | undefined, phase: 'dawn' | 'day' | 'dusk' | 'night'): ApartmentStatus {
    if (schedule === 'home' || !schedule) return 'present';
    if (schedule === 'day') return phase === 'day' ? 'work' : 'present';
    return phase === 'night' || phase === 'dusk' ? 'work' : 'present';
  }

  static randDays(min: number, max: number): number {
    return min + Math.floor(Math.random() * (max - min + 1));
  }

  // ----- Spécialistes : le prix payé fixe le délai d'intervention -----

  static specialistTierCost(tier: SpecialistTier): number {
    return CONFIG.specialistTiers[tier].cost;
  }

  /** Délai en jours avant l'intervention : 0 = dans la journée (urgence). */
  static specialistDelay(tier: SpecialistTier): number {
    const t = CONFIG.specialistTiers[tier];
    return t.minDelay === t.maxDelay ? t.minDelay : GameRules.randDays(t.minDelay, t.maxDelay);
  }

  /** Planning des interventions sur les `horizon` prochains jours (J+1..J+horizon). */
  static specialistPlanning(
    specialists: SpecialistSave[],
    currentDay: number,
    horizon: number
  ): { day: number; items: SpecialistSave[] }[] {
    const days: { day: number; items: SpecialistSave[] }[] = [];
    for (let d = currentDay + 1; d <= currentDay + horizon; d++) {
      days.push({ day: d, items: specialists.filter((s) => s.arrivalDay === d) });
    }
    return days;
  }

  // ----- V1 : contrats -----

  static contractProgress(target: { type: string; value: number }, gm: {
    questsResolved: number;
    day: number;
    reputation: number;
    money: number;
    weekStartQuests: number;
    investigations: number;
    commonMin: number;
  }): number {
    switch (target.type) {
      case 'quests':
        return gm.questsResolved - gm.weekStartQuests;
      case 'investigations':
        return gm.investigations;
      case 'reputation':
        return gm.reputation;
      case 'money':
        return gm.money;
      case 'commonCondition':
        return gm.commonMin;
      default:
        return 0;
    }
  }

  static contractDone(target: { type: string; value: number }, progress: number): boolean {
    return progress >= target.value;
  }

  // ----- V2 : économie -----

  /** Loyer encaissé pour un résident : 0 si vacant, verrouillé ou s'il retient son paiement (confiance <= -1). `base` = loyer selon richesse/carrière (LifeRules.rentForResident), défaut CONFIG.rentPerApartment. */
  static rentFor(status: ApartmentStatus, trust: number, base = CONFIG.rentPerApartment): number {
    if (status === 'vacant' || status === 'locked') return 0;
    if (trust <= -1) return 0;
    return base;
  }

  static rentWithheld(status: ApartmentStatus, trust: number): boolean {
    return status !== 'vacant' && status !== 'locked' && trust <= -1;
  }

  static loanRepayToday(loan: { remaining: number; perDay: number } | null | undefined): number {
    if (!loan || loan.remaining <= 0) return 0;
    return Math.min(loan.perDay, loan.remaining);
  }

  // ----- V2 : alliances dynamiques -----

  static pairKey(a: string, b: string): string {
    return a < b ? a + '|' + b : b + '|' + a;
  }

  /** Affinité de base entre deux résidents : profils (âge, richesse, palier) + affinités déclarées. */
  static baseAffinity(a: ResidentData, b: ResidentData, columns: number): number {
    let v = a.affinities?.[b.id] ?? b.affinities?.[a.id] ?? 0;
    if (a.age !== undefined && b.age !== undefined && Math.abs(a.age - b.age) <= 10) v += 1;
    if (a.wealth && a.wealth === b.wealth) v += 1;
    if (Math.floor(a.apartment / columns) === Math.floor(b.apartment / columns)) v += 1;
    return Math.max(-3, Math.min(3, v));
  }

  /** Taille du plus grand bloc uni (composante connexe d'affinité >= seuil). */
  static biggestBloc(residents: ResidentData[], alliances: Record<string, number>, columns: number, minAffinity = 2): number {
    const ids = residents.map((r) => r.id);
    const adj = new Map<string, string[]>();
    for (const a of ids) adj.set(a, []);
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const aff = GameRules.baseAffinity(residents[i], residents[j], columns) + (alliances[GameRules.pairKey(ids[i], ids[j])] ?? 0);
        if (aff >= minAffinity) {
          adj.get(ids[i])!.push(ids[j]);
          adj.get(ids[j])!.push(ids[i]);
        }
      }
    }
    let best = ids.length ? 1 : 0;
    const seen = new Set<string>();
    for (const start of ids) {
      if (seen.has(start)) continue;
      let size = 0;
      const stack = [start];
      seen.add(start);
      while (stack.length) {
        const cur = stack.pop()!;
        size++;
        for (const nxt of adj.get(cur) ?? []) {
          if (!seen.has(nxt)) {
            seen.add(nxt);
            stack.push(nxt);
          }
        }
      }
      best = Math.max(best, size);
    }
    return best;
  }

  // ----- V3 : mystère global -----

  /** Chance qu'une accusation convainque le conseil, selon le nombre d'indices récoltés. */
  static accusationSuccessChance(clueCount: number): number {
    return Math.max(0.05, Math.min(0.95, 0.3 + 0.22 * clueCount));
  }

  /** Réputation sous laquelle les voisins mentent (faux témoignage : un leurre s'ajoute aux suspects). */
  static liesWhen(reputation: number): boolean {
    return reputation < CONFIG.liesReputationBelow;
  }

  // ----- V3 : compétences -----

  static skillLevel(xp: number, thresholds: number[] = CONFIG.skillXpThresholds): number {
    let lvl = 0;
    for (const t of thresholds) if (xp >= t) lvl++;
    return lvl;
  }

  static skillXp(skills: Partial<Record<XpTrack, number>> | undefined, track: XpTrack): number {
    return skills?.[track] ?? 0;
  }

  // ----- V3 : parties communes -----

  static decayCommon(condition: number): number {
    return Math.max(0, condition - CONFIG.commonDecayPerDay);
  }

  static commonNeedsInspection(condition: number): boolean {
    return condition < CONFIG.commonWarnThreshold;
  }

  // ----- Entretien de l'immeuble -----

  /** État général d'entretien de l'immeuble (0-100) : moyenne arrondie des conditions des parties communes. */
  static buildingUpkeep(areas: Record<string, number>): number {
    const vals = Object.values(areas);
    if (!vals.length) return 100;
    const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
    return GameRules.clamp(Math.round(avg));
  }

  /** Plafond de tâches d'entretien traitées par le concierge lui-même dans la journée. */
  static canDoMaintenance(doneToday: number, max = CONFIG.maintenanceMaxPerDay): boolean {
    return doneToday < max;
  }

  /**
   * Prochaine tâche d'entretien à proposer (en quête) : zones < 100 éligibles, en priorité
   * celles sous le seuil d'alerte ; tâche globale éligible si au moins une zone < 100.
   */
  static pickMaintenanceTask(
    tasks: MaintenanceTaskData[],
    areas: Record<string, number>,
    warn = CONFIG.commonWarnThreshold
  ): MaintenanceTaskData | undefined {
    const eligible = tasks.filter((t) => {
      if (t.allAreas) return Object.values(areas).some((v) => v < 100);
      const c = areas[t.areaId];
      return c !== undefined && c < 100;
    });
    if (!eligible.length) return undefined;
    const urgent = eligible.filter((t) => {
      if (t.allAreas) return Object.values(areas).some((v) => v < warn);
      const c = areas[t.areaId];
      return c !== undefined && c < warn;
    });
    const pool = urgent.length ? urgent : eligible;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // ----- Niveau de l'immeuble & propreté -----

  static clampLevel(level: number): number {
    return Math.max(1, Math.min(CONFIG.buildingMaxLevel, Math.round(level)));
  }

  /** Propreté max de l'immeuble pour un niveau : 20, 40, 60, 80, 100. */
  static maxCleanForLevel(level: number): number {
    return GameRules.clampLevel(level) * CONFIG.cleanPerLevel;
  }

  /** Un étage est ouvert si la propreté max du niveau atteint son seuil (20=RDC, 40=1er, 60=2e, 80=3e). */
  static isFloorUnlocked(level: number, floor: number): boolean {
    if (!Number.isFinite(floor) || floor <= 0) return true;
    return GameRules.maxCleanForLevel(level) >= CONFIG.cleanPerLevel * (floor + 1);
  }

  static unlockedFloorCount(level: number, floors: number): number {
    let n = 0;
    for (let f = 0; f < floors; f++) if (GameRules.isFloorUnlocked(level, f)) n++;
    return n;
  }

  /** Prérequis pour ATTEINDRE `level` : réputation minimale + nombre d'améliorations votées au conseil. */
  static levelRequirement(level: number): { reputation: number; improvements: number } {
    const l = GameRules.clampLevel(level);
    return {
      reputation: CONFIG.levelReputation[l - 1] ?? 0,
      improvements: CONFIG.levelImprovements[l - 1] ?? 0
    };
  }

  /** Nombre d'améliorations de l'immeuble (kind 'improvement') votées au conseil syndical. */
  static ownedImprovementsCount(proposals: CouncilProposalData[], owned: string[]): number {
    return proposals.filter((p) => p.kind === 'improvement' && owned.includes(p.id)).length;
  }

  /** Peut-on passer du niveau actuel au suivant ? Réputation + améliorations du conseil requises. */
  static canLevelUp(currentLevel: number, reputation: number, improvementsOwned: number): boolean {
    const cur = GameRules.clampLevel(currentLevel);
    if (cur >= CONFIG.buildingMaxLevel) return false;
    const req = GameRules.levelRequirement(cur + 1);
    return reputation >= req.reputation && improvementsOwned >= req.improvements;
  }

  /** Propreté courante bornée [0, maxClean(niveau)]. */
  static clampClean(v: number, level: number): number {
    return Math.max(0, Math.min(GameRules.maxCleanForLevel(level), Math.round(v)));
  }

  static decayClean(clean: number, level: number, decay = CONFIG.cleanDecayPerDay): number {
    return GameRules.clampClean(clean - decay, level);
  }

  /** Immeuble insalubre : propreté à 0 (pénalité). */
  static isInsalubrious(clean: number): boolean {
    return clean <= 0;
  }

  /** Avertissement visuel quand la propreté descend sous le ratio du max (mais > 0). */
  static cleanWarning(clean: number, level: number): boolean {
    return clean > 0 && clean < GameRules.maxCleanForLevel(level) * CONFIG.insalubrityWarnRatio;
  }

  /** Propreté restaurée chaque jour par les améliorations votées (contrat de nettoyage...). */
  static councilCleanPerDay(proposals: CouncilProposalData[], owned: string[]): number {
    return proposals.reduce((sum, p) => (owned.includes(p.id) ? sum + (p.cleanPerDay ?? 0) : sum), 0);
  }

  static levelName(level: number): string {
    const names = ['', 'Insalubre', 'En ordre', 'Confortable', 'Rénové', 'Prestigieux'];
    return names[GameRules.clampLevel(level)] ?? names[1];
  }

  static floorLabel(floor: number): string {
    if (floor <= 0) return 'RDC';
    if (floor === 1) return '1er étage';
    return floor + 'e étage';
  }

  /** Migration vieilles sauvegardes (sans buildingLevel) : niveau déduit du plus haut étage occupé. */
  static migratedLevel(apartments: Record<string, ApartmentSave>, columns: number): number {
    const cols = Math.max(1, columns || 1);
    let topFloor = 0;
    for (const key of Object.keys(apartments)) {
      const st = apartments[key]?.status;
      if (st === 'present' || st === 'work' || st === 'vacation') {
        topFloor = Math.max(topFloor, Math.floor(Number(key) / cols));
      }
    }
    return GameRules.clampLevel(topFloor + 1);
  }

  // ----- Planning : agenda façon Outlook (créneaux 4h matin / 4h après-midi / 2h soir) -----

  /** Durée d'une action en heures (0 = simple discussion, 4 = très compliqué). Champ `hours` prioritaire, sinon dérivé de ap/urgence. */
  static questHours(q: QuestData): number {
    if (q.hours !== undefined) return Math.max(0, Math.min(4, Math.round(q.hours)));
    const ap = GameRules.questApCost(q);
    if (ap <= 1 && (q.xpTrack ?? '') === 'mediation') return 0;
    return Math.min(4, ap + ((q.urgence ?? 1) >= 3 ? 1 : 0));
  }

  /** Durée effective d'une option précise : 0h pour une option passive/immédiate ; gain de temps sur option payante déléguée. */
  static choiceHours(q: QuestData, c?: QuestChoice | null): number {
    if (!c) return GameRules.questHours(q);
    if (c.hours !== undefined) return Math.max(0, Math.min(4, Math.round(c.hours)));
    const lbl = c.label.toLowerCase();
    if (
      /^(ignorer|laisser|ne rien|refuser|prévenir le syndic sans rien|sans rien toucher)/.test(lbl) ||
      lbl.includes('sans rien toucher')
    ) {
      return 0;
    }
    const base = GameRules.questHours(q);
    if (c.money <= -6 && base >= 2) return Math.max(1, base - 1);
    return base;
  }

  /** Créneau contenant l'heure de jeu donnée, null hors créneaux (nuit). */
  static slotOfHour(hour: number, slots: PlanningSlotDef[] = CONFIG.planningSlots): PlanningSlotId | null {
    const eps = 1e-9;
    for (const s of slots) {
      if (hour >= s.startHour - eps && hour < s.startHour + s.hours - eps) return s.id;
    }
    return null;
  }

  /** Créneau encore à venir à l'heure donnée (début strictement après) : seul planifiable pour aujourd'hui. */
  static slotIsUpcoming(hour: number, slotId: PlanningSlotId, slots: PlanningSlotDef[] = CONFIG.planningSlots): boolean {
    return GameRules.slotDef(slotId, slots).startHour > hour + 1e-9;
  }

  /** Créneau déjà terminé à l'heure donnée (fin <= heure) : passé aujourd'hui. */
  static slotIsPast(hour: number, slotId: PlanningSlotId, slots: PlanningSlotDef[] = CONFIG.planningSlots): boolean {
    const s = GameRules.slotDef(slotId, slots);
    return s.startHour + s.hours <= hour + 1e-9;
  }

  static slotDef(slotId: PlanningSlotId, slots: PlanningSlotDef[] = CONFIG.planningSlots): PlanningSlotDef {
    return slots.find((s) => s.id === slotId) ?? slots[0];
  }

  static slotCapacity(slotId: PlanningSlotId, slots: PlanningSlotDef[] = CONFIG.planningSlots): number {
    return GameRules.slotDef(slotId, slots).hours;
  }

  /** Créneau courant à la progression p de la journée (heure de jeu = TimeSystem.hourAt). */
  static currentSlotId(progress: number, slots: PlanningSlotDef[] = CONFIG.planningSlots): PlanningSlotId | null {
    return GameRules.slotOfHour(TimeSystem.hourAt(progress), slots);
  }

  /** Heures déjà occupées dans (day, slot) par les entrées planifiées. */
  static hoursUsedInSlot(schedule: ScheduledEntry[], day: number, slotId: PlanningSlotId): number {
    return schedule.filter((e) => e.day === day && e.slot === slotId).reduce((sum, e) => sum + e.hours, 0);
  }

  static slotRemaining(schedule: ScheduledEntry[], day: number, slotId: PlanningSlotId, slots: PlanningSlotDef[] = CONFIG.planningSlots): number {
    return GameRules.slotCapacity(slotId, slots) - GameRules.hoursUsedInSlot(schedule, day, slotId);
  }

  /** `hours` tient dans le créneau (les actions de 0h ne consomment rien). */
  static canFitSlot(schedule: ScheduledEntry[], day: number, slotId: PlanningSlotId, hours: number, slots: PlanningSlotDef[] = CONFIG.planningSlots): boolean {
    return hours <= 0 || GameRules.slotRemaining(schedule, day, slotId, slots) >= hours;
  }

  /** Créneaux ordonnés à partir de (fromDay, fromSlot inclus), sur `horizon` jours. */
  static slotSequence(fromDay: number, fromSlotId: PlanningSlotId | null, horizon: number, slots: PlanningSlotDef[] = CONFIG.planningSlots): { day: number; slot: PlanningSlotId }[] {
    const out: { day: number; slot: PlanningSlotId }[] = [];
    for (let d = fromDay; d <= fromDay + horizon; d++) {
      for (const s of slots) {
        if (d === fromDay && fromSlotId !== null && slots.findIndex((x) => x.id === fromSlotId) > slots.findIndex((x) => x.id === s.id)) continue;
        out.push({ day: d, slot: s.id });
      }
    }
    return out;
  }

  /** Premier créneau à partir de (fromDay, fromSlot) pouvant accueillir `hours` sur l'horizon ; null si aucun (ou hours = 0). */
  static findSlotFor(schedule: ScheduledEntry[], fromDay: number, fromSlotId: PlanningSlotId | null, hours: number, horizon: number, slots: PlanningSlotDef[] = CONFIG.planningSlots): { day: number; slot: PlanningSlotId } | null {
    if (hours <= 0) return null;
    for (const c of GameRules.slotSequence(fromDay, fromSlotId, horizon, slots)) {
      if (GameRules.canFitSlot(schedule, c.day, c.slot, hours, slots)) return c;
    }
    return null;
  }

  /** Jours écoulés entre la réception de la quête et sa résolution. */
  static daysDelayed(receivedDay: number, day: number): number {
    return Math.max(0, day - receivedDay);
  }

  /** Bonus de réputation après délai : bonus de vitesse +3 (jour même) / +2 (J+1) / +1 (J+2) / 0 ensuite, ajouté aux bonus positifs (les malus ne changent pas). */
  static reputationAfterDelay(rep: number, daysDelayed: number, bonusByDelay: number[] = CONFIG.speedBonusByDelay): number {
    if (rep <= 0) return rep;
    const bonus = daysDelayed < bonusByDelay.length ? bonusByDelay[daysDelayed] : 0;
    return rep + Math.max(0, bonus);
  }

  /** Satisfaction réduite quand on fait soi-même une tâche d'artisan (fraction du bonus conservée). */
  static selfDoneReputation(rep: number, factor: number = CONFIG.selfDoneSatisfactionFactor): number {
    if (rep <= 0) return rep;
    return Math.floor(rep * factor);
  }

  /** Meilleur choix d'une quête (max réputation + argent) : exécuté automatiquement à l'arrivée d'un créneau planifié. */
  static bestChoice(choices: QuestChoice[]): QuestChoice {
    return [...choices].sort((a, b) => b.reputation + b.money - (a.reputation + a.money))[0];
  }

  /** Grille de l'agenda : jours × créneaux avec entrées, heures occupées et restantes. */
  static planningGrid(schedule: ScheduledEntry[], currentDay: number, horizon: number, slots: PlanningSlotDef[] = CONFIG.planningSlots): PlanningGrid {
    const days: PlanningGrid['days'] = [];
    for (let d = currentDay; d <= currentDay + horizon; d++) {
      days.push({
        day: d,
        slots: slots.map((s) => {
          const entries = schedule.filter((e) => e.day === d && e.slot === s.id);
          const used = entries.reduce((sum, e) => sum + e.hours, 0);
          return { id: s.id, capacity: s.hours, used, remaining: s.hours - used, entries };
        })
      });
    }
    return { days };
  }
}
