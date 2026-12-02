import { CONFIG } from '../core/GameConfig';
import { BalanceRules } from '../core/BalanceRules';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { LifeRules } from '../core/LifeRules';
import { assignDeadline } from '../core/DeadlineRules';
import { resolveChoiceOutcome } from '../core/ChoiceRules';
import { SpawnRules } from './SpawnRules';
import { RelationRules } from '../core/RelationRules';
import { adjustedHours } from '../core/ProactiveActions';
import { LodgeUpgrades } from '../core/LodgeUpgrades';
import { ScenarioRules } from '../core/ScenarioRules';
import { callBridge } from '../ui/UiBridge';
import type { Building } from '../world/Building';
import { commonAreaLabel, specialQuest } from '../core/specialQuests';
import { buildFilterCtx, categoriesToday, interpolateForSpawn, residentPickOk, spawnWeightFor } from './QuestDynamic';
import { sfx, haptic } from '../audio';
import type { DayPhase } from '../core/TimeSystem';
import type { Apartment } from '../world/Apartment';
import type { PlanningSlotId, QuestChoice, QuestData } from '../core/types';
import type { ScheduleSystem } from './ScheduleSystem';

export interface PendingQuest {
  data: QuestData;
  apartment: Apartment | null;
  /** Zone des parties communes (hall, paliers, cave, toit, *) pour une tâche d'entretien indépendante des locataires. */
  commonAreaId?: string;
  /** Criticité propre (0..1) pour les quêtes d'entretien sans appartement. */
  criticality?: number;
  cardEl: HTMLElement | null;
  bubbleEl: HTMLElement | null;
  postponed?: boolean;
  /** jour de réception (pour la décroissance du bonus de réputation des quêtes planifiées). */
  receivedDay?: number;
  /** Échéance en heures in-game (chantier 03) : scellée au spawn, lisible par le joueur. */
  spawnDay?: number;
  spawnHour?: number;
  deadlineDay?: number;
  deadlineHour?: number;
  /** Choix de résolution sélectionné dans la fiche (sélecteur radio) : appliqué à l'exécution du créneau planifié. */
  chosenChoice?: QuestChoice;
  selfDone?: boolean;
}

/** Options de résolution : skipHours = créneau déjà réservé (exécution planifiée), daysDelayed/selfDone = bonus ajustés. */
export interface ResolveOpts {
  skipHours?: boolean;
  daysDelayed?: number;
  selfDone?: boolean;
}

interface ScheduledFollowup {
  questId: string;
  apartmentIndex?: number;
  residentId?: string;
}

export class QuestSystem {
  queue: PendingQuest[] = [];
  onQueueChanged: (() => void) | null = null;
  onFirstQuest: (() => void) | null = null;
  onQuestResolved: ((p: PendingQuest, c: QuestChoice | null) => void) | null = null;
  onBalanceEvent: ((type: string, detail?: Record<string, unknown>) => void) | null = null;
  private timer = 0;
  private elapsed = 0;
  private nextDelay = CONFIG.questInterval;
  private firstSpawned = false;
  private followups: QuestData[] = [];
  private followupsNextDay: ScheduledFollowup[] = [];
  private residentCooldownUntil: Record<string, { until: number; day: number }> = {};
  private phase: DayPhase = 'day';
  private phaseQueue: { q: QuestData; apt?: Apartment; residentId?: string }[] = [];
  /** Emploi du temps (agenda) : injection depuis main pour éviter une dépendance circulaire. */
  scheduler: ScheduleSystem | null = null;
  /** Heure de jeu courante (mise à jour par main chaque frame) : sert à sceller les échéances. */
  hourNow = 12;

  constructor(private building: Building) {}

  update(dt: number, phase: DayPhase = 'day'): void {
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    this.elapsed += dt;
    this.phase = phase;
    while (this.followups.length && this.residentQueueCount() < CONFIG.maxQueue) {
      const f = this.followups[0];
      if (SpawnRules.awayForDays(this.building, f.residentId) || !this.canSpawnFollowup(f)) {
        this.followups.shift();
        this.followupsNextDay.push({ questId: f.id, residentId: f.residentId });
        continue;
      }
      if (!GameRules.questAllowedInPhase(f, phase) || SpawnRules.blocksSpawnNow(this.building, f.residentId, f.urgence ?? 1)) break;
      if (!this.spawn(f)) break;
      this.followups.shift();
    }
    for (let i = this.phaseQueue.length - 1; i >= 0; i--) {
      const f = this.phaseQueue[i];
      if (f.q.maintenance === undefined && this.residentQueueCount() >= CONFIG.maxQueue) break;
      if (!GameRules.questAllowedInPhase(f.q, phase)) continue;
      const resId = f.residentId ?? f.q.residentId;
      if (SpawnRules.awayForDays(this.building, resId) || !this.canSpawnFollowup(f.q)) {
        this.phaseQueue.splice(i, 1);
        this.followupsNextDay.push({ questId: f.q.id, apartmentIndex: f.apt?.index, residentId: resId });
        continue;
      }
      if (SpawnRules.blocksSpawnNow(this.building, resId, f.q.urgence ?? 1)) continue;
      this.phaseQueue.splice(i, 1);
      if (f.apt) {
        if (!f.apt.activeQuest) this.spawnAt(f.q, f.apt);
      } else {
        this.spawn(f.q);
      }
    }
    this.timer += dt;
    if (this.timer >= this.nextDelay) {
      this.timer = 0;
      this.nextDelay = GameRules.questNextDelay(phase);
      this.trySpawn();
    }
  }

  /** Appelé au changement de jour : cascades et quêtes reportées. */
  onNewDay(): void {
    this.timer = 0;
    this.nextDelay = GameRules.questNextDelay(this.phase);
    this.residentCooldownUntil = {};
    const list = this.followupsNextDay;
    this.followupsNextDay = [];
    for (const f of list) {
      const q = specialQuest(f.questId, f.residentId) ?? GameManager.instance.questById(f.questId);
      if (!q) continue;
      this.scheduleNextDay(q, f.apartmentIndex, f.residentId);
    }
  }

  /** Nombre de doléances de locataires en file (les tâches d'entretien du bâtiment s'ajoutent en contrainte supplémentaire). */
  private residentQueueCount(): number {
    return this.queue.filter((p) => p.data.maintenance === undefined).length;
  }

  /** Délai dur après clôture : aucun tirage aléatoire pour ce voisin avant residentQuestCooldown. */
  private onResidentCooldown(residentId: string): boolean {
    const cd = this.residentCooldownUntil[residentId];
    return !!cd && cd.day === GameManager.instance.day && this.elapsed < cd.until;
  }

  /** Délai étendu (2x) : tant qu'un autre voisin est éligible, on évite de re-solliciter ce voisin. */
  private onSoftCooldown(residentId: string): boolean {
    const cd = this.residentCooldownUntil[residentId];
    return !!cd && cd.day === GameManager.instance.day && this.elapsed < cd.until + CONFIG.residentQuestCooldown;
  }

  /** Programme une quête différée : spawn si éligible, sinon repli phase (phaseQueue) ou lendemain (absence/quota arc). */
  private scheduleNextDay(q: QuestData, apartmentIndex?: number, residentId?: string): void {
    const resId = residentId ?? q.residentId;
    const apt = apartmentIndex !== undefined ? this.building.apartments[apartmentIndex] : undefined;
    if (SpawnRules.awayForDays(this.building, resId) || !this.canSpawnFollowup(q)) {
      this.followupsNextDay.push({ questId: q.id, apartmentIndex, residentId: resId });
      return;
    }
    if (!GameRules.questAllowedInPhase(q, this.phase)) {
      this.phaseQueue.push({ q, apt, residentId: resId });
      return;
    }
    if (SpawnRules.blocksSpawnNow(this.building, resId, q.urgence ?? 1)) {
      this.followupsNextDay.push({ questId: q.id, apartmentIndex, residentId: resId });
      return;
    }
    if (apt) {
      if (!apt.activeQuest) this.spawnAt(q, apt);
    } else {
      this.spawn(q);
    }
  }

  /** Le voisin est absent pour plusieurs jours (vacances / vacance) ? */
  /** Le résident est-il disponible pour une quête du tirage aléatoire maintenant ? */
  private residentAvailable(residentId: string, urgence: number): boolean {
    const apt = this.building.apartmentOfResident(residentId);
    if (!apt || apt.activeQuest) return false;
    if (apt.floor !== undefined && !GameRules.isFloorUnlocked(GameManager.instance.buildingLevel, apt.floor)) return false;
    if (this.onResidentCooldown(residentId)) return false;
    return !SpawnRules.blocksSpawnNow(this.building, residentId, urgence);
  }

  /** Suite d'arc éligible aujourd'hui (pas déjà sortie le même jour, quota d'arc non atteint). */
  private canSpawnFollowup(q: QuestData): boolean {
    const gm = GameManager.instance;
    return GameRules.canSpawnFollowup(q, {
      day: gm.day,
      spawnedOn: gm.questSpawnedOn,
      arcToday: gm.arcToday,
      maxArcPerDay: CONFIG.maxArcQuestsPerDay
    });
  }

  private isCommonQuest(q: QuestData): boolean {
    return q.maintenance !== undefined || (!!q.areaId && !q.residentId);
  }

  private trySpawn(): void {
    const gm = GameManager.instance;
    const pool = [...(gm.poolQuests.length ? gm.poolQuests : gm.quests), ...gm.poolResidentQuests, ...gm.conciergeQuests];
    if (!pool.length) return;
    const commonConciergeCount = this.queue.filter((p) => p.apartment === null && p.data.maintenance === undefined).length;
    const mysteryReady = gm.day - gm.lastMysteryDay >= CONFIG.mysteryCooldownDays;
    const dynCtx = buildFilterCtx(this.building, this.phase, gm);
    const candidates = pool.filter(
      (q) =>
        GameRules.questAllowedInPhase(q, this.phase) &&
        (!q.mystery || mysteryReady) &&
        (this.isCommonQuest(q)
          ? q.maintenance !== undefined || commonConciergeCount < 2
          : residentPickOk(q, dynCtx, (id: string, u: number) => this.residentAvailable(id, u), () => gm.residents.some((r) => this.residentAvailable(r.id, 1))) &&
            SpawnRules.involvedResidentsPresent(this.building, q)) &&
        GameRules.canSpawnPoolQuest(q, {
          day: gm.day,
          spawnedOn: gm.questSpawnedOn,
          arcsStarted: gm.arcsStarted,
          arcToday: gm.arcToday,
          maxArcPerDay: CONFIG.maxArcQuestsPerDay
        })
    );
    if (!candidates.length) return;
    const preferred = candidates.filter((q) => !q.residentId || !this.onSoftCooldown(q.residentId));
    const finalPool = preferred.length ? preferred : candidates;
    // Chantier 12 — pondération unifiée : vie + conflits scénario + anti-répétition (catégorie / inédit).
    const cats = categoriesToday(gm, (id) => gm.questById(id));
    const pick = LifeRules.weightedPick(finalPool, (q) => spawnWeightFor(q, gm, this.phase, cats, false)) ?? LifeRules.weightedPick(finalPool, (q) => spawnWeightFor(q, gm, this.phase, cats, true));
    if (pick) this.spawn(pick);
  }

  private spawn(q: QuestData): boolean {
    const gmNow = GameManager.instance;
    // Chantier 05 — inspection préventive : risque de panne technique réduit de 50 % le lendemain.
    if (q.specialist && gmNow.preventiveShieldDay === gmNow.day && Math.random() < 0.5) return false;
    if (this.isCommonQuest(q)) return this.spawnCommon(q);
    if (this.residentQueueCount() >= CONFIG.maxQueue) return false;
    if (!SpawnRules.involvedResidentsPresent(this.building, q)) return false;
    const ownerApt = this.building.apartmentOfResident(q.residentId);
    let apt: Apartment | null = ownerApt;
    if (!ownerApt) {
      apt = this.firstFreePresent();
    } else if (ownerApt.activeQuest || SpawnRules.blocksSpawnNow(this.building, q.residentId, q.urgence ?? 1)) {
      return false;
    }
    if (!apt) return false;
    return this.spawnAt(q, apt);
  }

  /** Tâche des parties communes / conciergerie : totalement indépendante des locataires et de leurs appartements. */
  private spawnCommon(q: QuestData): boolean {
    const gm = GameManager.instance;
    if (this.queue.some((p) => p.data.id === q.id)) return false;
    if (GameRules.questSpawnedOnDay(gm.questSpawnedOn, q.id, gm.day)) return false;
    gm.questSpawnedOn[q.id] = gm.day;
    if (q.mystery) gm.lastMysteryDay = gm.day;
    const areaId = q.areaId ?? 'hall';
    const who = commonAreaLabel(areaId);
    const pending: PendingQuest = {
      data: q, apartment: null, commonAreaId: areaId, criticality: 0, cardEl: null, bubbleEl: null, receivedDay: gm.day
    };
    assignDeadline(pending, q.urgence ?? 1, gm.day, this.hourNow);
    pending.cardEl = callBridge('spawnCard', q, who, () => this.open(pending));
    pending.bubbleEl = callBridge('spawnBubble', q, who, '__common__', () => this.open(pending));
    this.queue.push(pending);
    this.afterSpawn(q, '', who, who);
    return true;
  }

  private choiceSummaries(q: QuestData) {
    return q.choices.map((ch, idx) => ({
      index: idx, label: ch.label, money: ch.money, reputation: ch.reputation, hours: GameRules.choiceHours(q, ch)
    }));
  }

  private afterSpawn(q: QuestData, resId: string, who: string, aptLabel: string): void {
    sfx.newQuest();
    if (!this.firstSpawned) { this.firstSpawned = true; this.onFirstQuest?.(); }
    this.onBalanceEvent?.('quest_spawned', {
      id: q.id, title: q.title, residentId: resId, residentName: who, apartment: aptLabel,
      involves: q.involves ?? null, specialist: q.specialist ?? null, xpTrack: q.xpTrack ?? null,
      mystery: q.mystery, urgence: q.urgence ?? 1, hours: GameRules.questHours(q),
      maintenance: q.maintenance ?? null, availableChoices: this.choiceSummaries(q)
    });
    this.onQueueChanged?.();
  }

  /** Premier appartement libre chez un voisin présent : jamais un appartement vacant ou en vacances ni juste après une quête. */
  private firstFreePresent(): Apartment | null {
    const gm = GameManager.instance;
    for (const a of this.building.apartments) {
      if (a.activeQuest || !a.resident) continue;
      if (this.onResidentCooldown(a.resident.id)) continue;
      const status = gm.getApartmentStatus(a.index);
      if (status === 'vacant' || status === 'vacation' || status === 'locked') continue;
      return a;
    }
    return null;
  }

  /** Spawn forcé sur un appartement précis (quêtes spéciales : cascades, vacances, communs...). Jamais sur un appartement vide ou un étage verrouillé (pas de résident installé). */
  spawnAt(q: QuestData, apt: Apartment): boolean {
    const gm = GameManager.instance;
    if (this.residentQueueCount() >= CONFIG.maxQueue) return false;
    if (apt.activeQuest) return false;
    const status = gm.getApartmentStatus(apt.index);
    if (!apt.resident || status === 'vacant' || status === 'locked') return false;
    if (GameRules.questSpawnedOnDay(gm.questSpawnedOn, q.id, gm.day)) return false;
    void apt.setQuest(q);
    gm.questSpawnedOn[q.id] = gm.day;
    if (q.mystery) gm.lastMysteryDay = gm.day;
    if (q.chain) {
      if (!gm.arcsStarted.includes(q.chain)) gm.arcsStarted.push(q.chain);
      gm.arcToday[q.chain] = (gm.arcToday[q.chain] ?? 0) + 1;
    }
    const data = interpolateForSpawn(q, apt, this.building, gm);
    const pending: PendingQuest = { data, apartment: apt, cardEl: null, bubbleEl: null, receivedDay: gm.day };
    assignDeadline(pending, q.urgence ?? 1, gm.day, this.hourNow);
    const who = apt.resident?.name ?? '?';
    const resId = apt.resident?.id ?? q.residentId;
    pending.cardEl = callBridge('spawnCard', data, who, () => this.open(pending));
    pending.bubbleEl = callBridge('spawnBubble', data, who, resId, () => this.open(pending));
    this.queue.push(pending);
    this.afterSpawn(q, resId, who, GameRules.apartmentLabel(apt.floor, apt.column));
    return true;
  }

  /** Spawn direct d'une quête fournie (ex. tâche d'entretien générée depuis maintenance.json). */
  spawnQuest(q: QuestData): void {
    this.spawn(q);
  }

  /** Spawn d'une quête spéciale générée côté code ; différée à sa phase si `when` ne correspond pas. */
  spawnSpecial(id: string, apt?: Apartment, residentId?: string): void {
    const q = specialQuest(id, residentId);
    if (!q) return;
    if (q.when && !GameRules.questAllowedInPhase(q, this.phase)) {
      this.phaseQueue.push({ q, apt, residentId });
      return;
    }
    if (apt) this.spawnAt(q, apt);
    else this.spawn(q);
  }

  open(p: PendingQuest | null): void {
    if (!p) return;
    sfx.tap();
    GameManager.instance.setPaused(true);
    const who = p.apartment?.resident?.name ?? commonAreaLabel(p.commonAreaId ?? p.data.areaId);
    this.onBalanceEvent?.('quest_opened', {
      id: p.data.id,
      title: p.data.title,
      criticality: Math.round((p.apartment?.criticality ?? p.criticality ?? 0) * 100) / 100
    });
    callBridge('showSheet', p, who);
  }

  dismissSheet(): void {
    callBridge('hideSheet');
    GameManager.instance.setPaused(false);
  }

  openFromApartment(apt: Apartment): void {
    this.open(this.queue.find((p) => p.apartment === apt) ?? null);
  }

  /** Coût d'action effectif d'une quête (skills bricolage inclus). */
  apCostFor(q: QuestData): number {
    const gm = GameManager.instance;
    let cost = GameRules.questApCost(q);
    if ((q.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 2) cost = Math.max(1, cost - 1);
    if ((q.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 3 && gm.useFreeSkillToday()) cost = 0;
    return cost;
  }

  /** Coût d'action de la réponse choisie (0-2 selon la valence), bonus bricolage inclus. */
  choiceCostFor(q: QuestData, c: QuestChoice): number {
    const gm = GameManager.instance;
    let cost = GameRules.choiceApCost(c);
    if ((q.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 2) cost = Math.max(0, cost - 1);
    if ((q.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 3 && gm.useFreeSkillToday()) cost = 0;
    return cost;
  }

  resolveChoice(p: PendingQuest, c: QuestChoice, opts: ResolveOpts = {}): void {
    const gm = GameManager.instance;
    const isMaintenanceDo = p.data.maintenance !== undefined && c === p.data.choices[0];
    if (isMaintenanceDo && !GameRules.canDoMaintenance(gm.maintenanceDoneToday)) {
      callBridge(
        'toast',
        'Maximum ' + CONFIG.maintenanceMaxPerDay + ' tâches d’entretien par jour : reportez-la ou appelez une société de nettoyage (Standard).'
      );
      sfx.error();
      return;
    }
    const hours = adjustedHours(p.data, c, gm.skillLevel('bricolage'));
    if (!opts.skipHours && hours > 0 && this.scheduler) {
      const placed = this.scheduler.placeNow(p.data.id);
      if (!placed) {
        const slot = this.scheduler.nowSlot();
        callBridge(
          'toast',
          slot
            ? 'Le créneau « ' + GameRules.slotDef(slot).label + ' » est plein (' + GameRules.slotRemaining(gm.schedule, gm.day, slot) + 'h restantes) : planifiez « ' + p.data.title + ' » dans un autre créneau.'
            : 'Hors créneaux (nuit) : « ' + p.data.title + ' » (' + hours + 'h) ne peut se faire que dans un créneau — planifiez-la dans les jours suivants.'
        );
        sfx.error();
        return;
      }
    }
    const resId = p.apartment?.resident?.id;
    const outcome = resolveChoiceOutcome(c, resId ? gm.getTrust(resId) : 0, gm.skillLevel('bricolage'));
    let rep = outcome.reputation;
    if (opts.selfDone) rep = GameRules.selfDoneReputation(rep);
    const baseRepAfterSelf = rep;
    rep = GameRules.reputationAfterDelay(rep, opts.daysDelayed ?? 0);
    const speedBonus = rep - baseRepAfterSelf;
    const eff = { ...c, reputation: rep, money: outcome.money, result: outcome.result };
    let money = eff.money;
    // Chantier 05 — Bricoleur niv. 3 : 1 dépannage bricolage payant gratuit par jour.
    if (opts.selfDone && money < 0 && (p.data.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 3 && gm.freeRepairUsedDay !== gm.day) {
      gm.freeRepairUsedDay = gm.day;
      money = 0;
      callBridge('toast', 'Dépannage gratuit : votre réputation de bricoleur dispense de frais (1×/jour).');
    }
    const bricoSaved = money < 0 && (p.data.xpTrack ?? 'bricolage') === 'bricolage' && gm.skillLevel('bricolage') >= 1 ? 1 : 0;
    if (bricoSaved) money += bricoSaved;
    const rewardMoney = BalanceRules.taskRewardMoney(p.data, eff, {
      daysDelayed: opts.daysDelayed ?? 0,
      trust: resId ? gm.getTrust(resId) : 0,
      selfDone: !!opts.selfDone
    }, gm.lodgeUpgrades);
    if (rewardMoney > 0) money += rewardMoney + ScenarioRules.tipBonus(gm.scenarioId);
    gm.applyDeltas(money, eff.reputation);
    gm.questsResolved++;
    gm.resolvedToday++;
    // Chantier 08 — registre de loge : prime d'enchaînement dès 3 tâches résolues dans la journée.
    if (LodgeUpgrades.hasUpgrade(gm.lodgeUpgrades, 'registre_cuir') && gm.resolvedToday >= 3) {
      gm.applyDeltas(4, 1);
      callBridge('floatText', '+4 F  +1 rép. (enchaînement)', 'pos');
    }
    if (isMaintenanceDo) gm.registerMaintenanceDone();
    if (p.data.xpTrack) {
      const xpGain = p.data.xpTrack === 'mediation' && p.data.involves ? 2 : 1;
      gm.addXp(p.data.xpTrack, xpGain);
    }
    // Chantier 01 — impacts relationnels explicites ou fallback dispute : deltas trust/liked par voisin.
    const relDeltas = RelationRules.resolveChoiceRelations(p.data, c, gm.residents, p.apartment ? { floor: p.apartment.floor, resident: p.apartment.resident, columns: gm.building?.columns ?? 2 } : null);
    const callerCovered = relDeltas.some((d) => d.residentId === resId);
    for (const d of relDeltas) {
      if (d.trust !== 0) gm.adjustTrust(d.residentId, d.trust);
      if (d.liked !== 0) gm.adjustLiked(d.residentId, d.liked);
    }
    if (c.cleanliness) {
      gm.cleanliness = GameRules.clampClean(gm.cleanliness + c.cleanliness, gm.buildingLevel);
      gm.emit('clean');
    }
    if (resId) {
      if (!callerCovered) {
        let dt = eff.reputation > 0 ? 1 : eff.reputation < 0 ? -1 : 0;
        if ((p.data.xpTrack ?? '') === 'mediation' && gm.skillLevel('mediation') >= 1 && dt > 0) dt += 1;
        if (dt !== 0) gm.adjustTrust(resId, dt);
      }
      const dm = eff.reputation > 0 ? CONFIG.moraleQuestGood : eff.reputation < 0 ? -CONFIG.moraleQuestBad : 0;
      if (dm !== 0) gm.adjustMorale(resId, dm);
    }

    const allNegative = money < 0 && eff.reputation < 0;
    if (allNegative) sfx.error();
    else sfx.success();
    haptic(15);
    this.showDeltas({ ...eff, money });
    p.apartment?.residentObj?.setMood(eff.reputation < 0 ? 'angry' : 'happy');
    const bonusNotes: string[] = [];
    if (speedBonus > 0) bonusNotes.push('+' + speedBonus + ' vitesse');
    if (bricoSaved > 0) bonusNotes.push('+1 F bricolage');
    if (rewardMoney > 0) bonusNotes.push('+' + rewardMoney + ' F résidence');
    const toastMsg = bonusNotes.length ? eff.result + ' [' + bonusNotes.join(', ') + ']' : eff.result;
    callBridge('toast', toastMsg);
    // Risque de récidive le lendemain lorsqu'on bricole soi-même une grosse panne nécessitant un spécialiste.
    if (opts.selfDone && p.data.specialist && Math.random() < BalanceRules.selfDoneRelapseChance(gm.skillLevel('bricolage'), gm.lodgeUpgrades)) {
      this.followupsNextDay.push({ questId: p.data.cascade ?? p.data.id, apartmentIndex: p.apartment?.index, residentId: resId ?? p.data.residentId });
      callBridge('toast', 'Bricolage provisoire : sans spécialiste, la panne risque de revenir demain !');
    }
    callBridge('hideSheet');
    const chosenIndex = p.data.choices.findIndex((x) => x === c || x.label === c.label);
    this.onBalanceEvent?.('quest_resolved', {
      id: p.data.id, title: p.data.title, residentId: resId ?? p.data.residentId,
      residentName: p.apartment?.resident?.name ?? null,
      apartment: p.apartment ? GameRules.apartmentLabel(p.apartment.floor, p.apartment.column) : null,
      involves: p.data.involves ?? null, specialist: p.data.specialist ?? null, xpTrack: p.data.xpTrack ?? null,
      chosenIndex, choiceLabel: eff.label, baseMoney: c.money, rewardMoney, money,
      baseReputation: c.reputation, speedBonus, reputation: eff.reputation, hours,
      selfDone: !!opts.selfDone, daysDelayed: opts.daysDelayed ?? 0, availableChoices: this.choiceSummaries(p.data)
    });
    this.onQuestResolved?.(p, eff);
    this.finish(p);
    if (outcome.cascadeId) this.followupsNextDay.push({ questId: outcome.cascadeId, apartmentIndex: p.apartment?.index, residentId: resId ?? p.data.residentId });
    const next = gm.questById(c.next ?? p.data.next ?? '');
    if (next) this.followups.push(next);
  }

  /**
   * Chantier 05 — Médiateur niv. 3 : « Apaiser » (1×/jour, 0h) remet la criticité
   * d'une doléance à 0 sans la résoudre.
   */
  calm(p: PendingQuest): boolean {
    const gm = GameManager.instance;
    if (gm.skillLevel('mediation') < 3 || gm.freeCalmUsedDay === gm.day) return false;
    gm.freeCalmUsedDay = gm.day;
    p.criticality = 0;
    if (p.apartment) p.apartment.criticality = 0;
    callBridge('toast', 'Vous prenez le temps d' + String.fromCharCode(8217) + 'apaiser « ' + p.data.title + ' » : la pression retombe.');
    sfx.success();
    gm.save();
    return true;
  }

  /** Choix du joueur (sélecteur radio de la fiche) : choix à heures > 0 => planification forcée ; 0h => résolution immédiate. */
  choose(p: PendingQuest, c: QuestChoice): boolean {
    if (!p.data.mystery && GameRules.choiceHours(p.data, c) > 0) {
      p.chosenChoice = c;
      return true;
    }
    this.resolveChoice(p, c);
    return false;
  }

  /** Planifie la quête dans un créneau de l'agenda (délégué au ScheduleSystem) ; la fiche se ferme, la quête reste en file. */
  plan(p: PendingQuest, day: number, slotId?: PlanningSlotId): boolean {
    if (!this.scheduler) return false;
    const ok = this.scheduler.plan(p.data.id, day, slotId);
    if (ok) {
      this.onBalanceEvent?.('quest_planned', {
        id: p.data.id, title: p.data.title, day, slot: slotId ?? 'auto',
        hours: p.selfDone ? GameRules.questHours(p.data) : GameRules.choiceHours(p.data, p.chosenChoice)
      });
      callBridge('hideSheet');
      GameManager.instance.setPaused(false);
    }
    return ok;
  }

  /** Tâche d'artisan (plomberie…) faite soi-même : meilleur choix, bonus de réputation réduit, heures prises dans le créneau courant. */
  resolveSelfDone(p: PendingQuest): void {
    const hours = GameRules.questHours(p.data);
    const best = GameRules.bestChoice(p.data.choices);
    callBridge('toast', '« ' + p.data.title + ' » fait par vous-même : ' + hours + 'h dans l’emploi du temps, satisfaction réduite (bonus rép. ×' + CONFIG.selfDoneSatisfactionFactor + ').');
    this.resolveChoice(p, best, { selfDone: true });
  }

  /** Refuse la quête (malus de réputation immédiat) : la quête quitte la file. Interdit si déjà planifiée. */
  refuse(p: PendingQuest): void {
    const gm = GameManager.instance;
    if (gm.schedule.some((e) => e.questId === p.data.id)) {
      sfx.error();
      callBridge('toast', 'Quête déjà planifiée : impossible de la supprimer ou de la modifier.');
      return;
    }
    gm.refusedToday++;
    gm.applyDeltas(0, -Math.round(CONFIG.refuseMalus * ScenarioRules.refuseEscalationMultiplier(gm.scenarioId)));
    const resId = p.apartment?.resident?.id;
    if (resId) {
      if (!GameRules.pardonneEscalade(gm.getTrust(resId))) gm.adjustTrust(resId, -1);
      gm.adjustMorale(resId, CONFIG.moraleEscalate);
    }
    sfx.error();
    haptic([40, 40]);
    callBridge('floatText', '-' + CONFIG.refuseMalus + ' rép.', 'neg');
    p.apartment?.residentObj?.setMood('angry');
    callBridge('toast', p.data.maintenance ? 'Tâche d’entretien ignorée. (−' + CONFIG.refuseMalus + ' rép.)' : 'Quête refusée : le voisin est mécontent. (−' + CONFIG.refuseMalus + ' rép.)');
    callBridge('hideSheet');
    this.onBalanceEvent?.('quest_refused', {
      id: p.data.id, title: p.data.title, residentId: resId ?? p.data.residentId, malus: -CONFIG.refuseMalus
    });
    this.onQuestResolved?.(p, null);
    this.finish(p);
  }

  /** Reporter la quête au lendemain : possible si le voisin nous fait confiance (ou skill médiateur niv. 3). Interdit si déjà planifiée. */
  postpone(p: PendingQuest): void {
    const gm = GameManager.instance;
    if (gm.schedule.some((e) => e.questId === p.data.id)) {
      sfx.error();
      callBridge('toast', 'Quête déjà planifiée : impossible de la modifier.');
      return;
    }
    const resId = p.apartment?.resident?.id;
    const trust = resId ? gm.getTrust(resId) : 0;
    const freeSkill = gm.skillLevel('mediation') >= 3 && gm.useFreeSkillToday();
    if (p.postponed) {
      callBridge('toast', 'Déjà reportée.');
      return;
    }
    const isMaintenance = p.data.maintenance !== undefined;
    if (!isMaintenance && !GameRules.canPostpone(trust) && !freeSkill) {
      sfx.error();
      callBridge('toast', 'Ce voisin ne vous fait pas confiance : impossible de reporter. La quête va échelonner.');
      return;
    }
    p.postponed = true;
    if (p.apartment) p.apartment.criticality = 0.4;
    else p.criticality = 0.4;
    sfx.tap();
    haptic(10);
    this.onBalanceEvent?.('quest_postponed', { id: p.data.id, title: p.data.title, residentId: resId ?? p.data.residentId });
    callBridge('toast', isMaintenance ? 'Tâche d’entretien reportée à demain.' : 'Reportée à demain. Le voisin vous fait confiance.');
    callBridge('hideSheet');
    gm.setPaused(false);
    gm.save();
  }

  private showDeltas(c: QuestChoice): void {
    if (c.money !== 0) callBridge('floatText', (c.money > 0 ? '+' : '') + c.money + ' F', c.money > 0 ? 'pos' : 'neg');
    if (c.reputation !== 0) callBridge('floatText', (c.reputation > 0 ? '+' : '') + c.reputation + ' rép.', c.reputation > 0 ? 'pos' : 'neg');
  }

  /** Escalade d'une tâche des parties communes expirée (sans locataire impliqué). */
  escalateCommon(p: PendingQuest): void {
    const gm = GameManager.instance;
    gm.escalatedToday++;
    const dr = -3;
    gm.applyDeltas(0, dr);
    sfx.error();
    haptic([40, 40]);
    callBridge('floatText', dr + ' rép.', 'neg');
    if (p.data.cascade) {
      this.followupsNextDay.push({ questId: p.data.cascade, residentId: '' });
      callBridge('toast', 'Problème non traité dans les communs : il reviendra demain !');
    }
    this.onBalanceEvent?.('quest_escalated', { id: p.data.id, title: p.data.title, residentId: '', malus: dr, cascade: p.data.cascade ?? null });
    this.onQuestResolved?.(p, null);
    this.finish(p);
  }

  escalate(apt: Apartment): void {
    const p = this.queue.find((x) => x.apartment === apt);
    if (!p) return;
    const gm = GameManager.instance;
    gm.escalatedToday++;
    let dr = Math.round(-5 * ScenarioRules.refuseEscalationMultiplier(gm.scenarioId));
    if (gm.skillLevel('mediation') >= 2) dr += 2;
    gm.applyDeltas(0, dr);
    const resId = apt.resident?.id;
    const status = gm.getApartmentStatus(apt.index);
    if (resId && status !== 'vacant' && status !== 'locked') {
      if (!GameRules.pardonneEscalade(gm.getTrust(resId))) gm.adjustTrust(resId, -1);
      gm.adjustMorale(resId, CONFIG.moraleEscalate);
    }
    sfx.error();
    haptic([40, 40]);
    callBridge('floatText', dr + ' rép.', 'neg');
    apt.residentObj?.setMood('angry');
    callBridge('toast', 'Trop tard... le voisin est mécontent. (' + dr + ' réputation)');
    if (p.data.cascade) {
      const below = this.apartmentBelow(apt);
      if (!below || SpawnRules.isAptInhabited(below)) {
        this.followupsNextDay.push({ questId: p.data.cascade, apartmentIndex: below?.index, residentId: below?.resident?.id ?? p.data.residentId });
        callBridge('toast', 'La fuite s’est propagée en dessous ! (quête demain)');
      }
    }
    this.onBalanceEvent?.('quest_escalated', { id: p.data.id, title: p.data.title, residentId: resId ?? p.data.residentId, malus: dr, cascade: p.data.cascade ?? null });
    this.onQuestResolved?.(p, null);
    this.finish(p);
  }

  private apartmentBelow(apt: Apartment): Apartment | undefined {
    const cols = GameManager.instance.building.columns || 2;
    const idx = apt.index - cols;
    return idx >= 0 ? this.building.apartments[idx] : undefined;
  }

  startInvestigation(p: PendingQuest): void {
    const gm = GameManager.instance;
    this.onBalanceEvent?.('investigation_started', { id: p.data.id, caseId: p.data.caseId });
    callBridge('hideSheet');
    gm.emit('startInvestigation', p);
  }

  finish(p: PendingQuest): void {
    this.queue = this.queue.filter((x) => x !== p);
    p.chosenChoice = undefined;
    p.selfDone = undefined;
    const resId = p.apartment?.resident?.id ?? p.data.residentId;
    if (resId) {
      this.residentCooldownUntil[resId] = {
        until: this.elapsed + CONFIG.residentQuestCooldown,
        day: GameManager.instance.day
      };
    }
    this.scheduler?.remove(p.data.id);
    void p.apartment?.setQuest(null);
    if (p.cardEl) callBridge('removeCard', p.cardEl);
    if (p.bubbleEl) callBridge('removeBubble', p.bubbleEl);
    GameManager.instance.save();
    GameManager.instance.setPaused(false);
    this.onQueueChanged?.();
  }
}
