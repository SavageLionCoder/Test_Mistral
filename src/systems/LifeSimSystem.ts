import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { LifeRules } from '../core/LifeRules';
import { TimeSystem } from '../core/TimeSystem';
import { callBridge } from '../ui/UiBridge';
import { sfx } from '../audio';
import type { Building } from '../world/Building';
import type { Apartment } from '../world/Apartment';
import { QuestSystem } from './QuestSystem';
import type { PendingQuest } from './QuestSystem';
import type { QuestChoice } from '../core/types';

/**
 * Simulateur de vie (mini-sim) : tick par heure de jeu simulée (24/jour, donc insensible
 * à la vitesse ×5) — bruit par appartement, repos des résidents, performance et événements
 * de carrière (promotion / avertissement / licenciement / redoublement), cambriolages et
 * fréquentations douteuses la nuit, puis au changement de jour : score + label de l'immeuble
 * (taudis..prestige), départs volontaires des bons citoyens, propagation des infestations.
 */
export class LifeSimSystem {
  /** Câblé par main.ts vers OccupancySystem.voluntaryDepart. */
  onVoluntaryLeave: ((residentId: string) => void) | null = null;
  private simT = 0;
  private lastTick = -1;
  private careerDay: Record<string, number> = {};

  constructor(private building: Building, private quests: QuestSystem) {}

  /** À appeler au changement de jour (depuis le callback de TimeSystem). */
  resetClock(): void {
    this.simT = 0;
    this.lastTick = -1;
  }

  update(dt: number, realHour?: number): void {
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    this.simT += dt;
    const hourDur = CONFIG.dayDuration / 24;
    const tick = Math.floor(this.simT / hourDur);
    while (this.lastTick < tick) {
      this.lastTick++;
      const hour = realHour !== undefined
        ? Math.floor(((realHour % 24) + 24) % 24)
        : (TimeSystem.DAY_START_HOUR + this.lastTick) % 24;
      this.hourlyTick(hour);
    }
  }

  private hourlyTick(hour: number): void {
    const gm = GameManager.instance;
    const columns = gm.building?.columns || 2;
    const upkeep = GameRules.buildingUpkeep(gm.commonAreas);
    for (const apt of this.building.apartments) {
      if (!apt.resident || this.isEmptyApt(apt)) continue;
      const below = apt.index - columns >= 0 ? this.building.apartments[apt.index - columns] : undefined;
      const life = gm.getResidentLife(apt.resident.id);
      gm.life.building.noise[String(apt.index)] = LifeRules.apartmentNoise({
        urgence: apt.activeQuest?.urgence ?? 0,
        belowUrgence: below?.activeQuest?.urgence ?? 0,
        upkeep,
        floor: apt.floor,
        infested: life.infested,
        shadyVisits: life.shadyVisits
      });
    }
    for (const apt of this.building.apartments) {
      const res = apt.resident;
      if (!res || this.isEmptyApt(apt)) continue;
      const status = gm.getApartmentStatus(apt.index);
      const noise = gm.life.building.noise[String(apt.index)] ?? 0;
      const life = gm.getResidentLife(res.id);
      const rest = GameRules.clamp(life.rest + LifeRules.restDeltaForHour(hour, noise, status, res.schedule));
      if (rest !== life.rest) gm.life.residents[res.id] = { ...life, rest };
      let state: 'sleep' | 'tired' | 'infested' | 'shady' | null = null;
      if (life.infested) state = 'infested';
      else if (life.shadyVisits > 0) state = 'shady';
      else if (LifeRules.isSleepHour(hour) && status === 'present') state = 'sleep';
      else if (rest < 30) state = 'tired';
      apt.setLifeState(state);
      this.careerCheck(apt, hour);
    }
    if (hour === CONFIG.lifeBurglaryHour) this.nightBurglary();
    if (hour === CONFIG.lifeShadySpawnHour) this.nightShadyVisits();
  }

  /** Appartement sans résident vivant (vide ou étage verrouillé) : aucun événement de vie, aucun mécontentement. */
  private isEmptyApt(apt: Apartment): boolean {
    const status = GameManager.instance.getApartmentStatus(apt.index);
    return status === 'vacant' || status === 'locked';
  }

  /** Bilan de carrière au plus une fois tous les lifeCareerCooldownDays jours par résident (aux heures ouvrées). */
  private careerCheck(apt: Apartment, hour: number): void {
    const gm = GameManager.instance;
    const res = apt.resident;
    if (!res || this.isEmptyApt(apt)) return;
    const life = gm.getResidentLife(res.id);
    const kind = life.career <= -2 ? 'unemployed' : res.occupation?.kind ?? 'home';
    const checkHour =
      kind === 'study' ? CONFIG.lifeStudyCheckHour : kind === 'unemployed' ? CONFIG.lifeRehireCheckHour : CONFIG.lifeWorkCheckHour;
    const lastDay = this.careerDay[res.id] ?? -99;
    if (hour !== checkHour || gm.day - lastDay < CONFIG.lifeCareerCooldownDays) return;
    this.careerDay[res.id] = gm.day;
    const noise = gm.life.building.noise[String(apt.index)] ?? 0;
    const perf = LifeRules.performanceOf(life.rest, gm.getMorale(res.id), noise);
    const event = LifeRules.careerEvent(perf, kind, life.warnings);
    if (!event) return;
    gm.setResidentLife(res.id, LifeRules.applyCareer(life, event));
    const next = gm.getResidentLife(res.id);
    const name = res.name;
    if (event === 'promotion') {
      if (kind === 'study') {
        callBridge('toast', name + ' réussit brillamment ses examens !');
        this.quests.spawnSpecial('promotion', apt, res.id);
      } else {
        callBridge('toast', name + ' décroche une promotion !');
        this.quests.spawnSpecial(next.career >= 2 ? 'voiture_neuve' : 'promotion', apt, res.id);
      }
      sfx.win();
    } else if (event === 'warning') {
      callBridge('toast', name + ' a fait une erreur au travail/études (nuits agitées ?) : avertissement.');
      this.quests.spawnSpecial('avertissement', apt, res.id);
      if (Math.random() < CONFIG.lifeShadyChanceOnWarning) {
        gm.setResidentLife(res.id, { ...gm.getResidentLife(res.id), shadyVisits: Math.min(3, next.shadyVisits + 1) });
      }
      sfx.error();
    } else if (event === 'fired') {
      callBridge('toast', name + ' est licencié(e) après ses erreurs : chômage, charges impayées en vue…');
      gm.adjustMorale(res.id, -8);
      this.quests.spawnSpecial('licenciement', apt, res.id);
      if (Math.random() < CONFIG.lifeShadyChanceOnFired) {
        gm.setResidentLife(res.id, { ...gm.getResidentLife(res.id), shadyVisits: Math.min(3, gm.getResidentLife(res.id).shadyVisits + 1) });
      }
      sfx.error();
    } else if (event === 'redoublement') {
      callBridge('toast', name + ' rate ses partiels (tapage nocturne) et redouble.');
      gm.adjustMorale(res.id, -6);
      this.quests.spawnSpecial('redoublement', apt, res.id);
      sfx.error();
    } else if (event === 'hired') {
      callBridge('toast', name + ' retrouve un emploi ! Les charges seront payées.');
      sfx.success();
    }
    gm.save();
  }

  /** Cambriolage de nuit si la sécurité de l'immeuble est basse. */
  private nightBurglary(): void {
    const gm = GameManager.instance;
    const security = gm.life.building.security;
    if (Math.random() >= LifeRules.burglaryChance(security)) return;
    const candidates = this.building.apartments.filter(
      (a) => a.resident && gm.getApartmentStatus(a.index) === 'present' && !a.activeQuest
    );
    const apt = candidates[Math.floor(Math.random() * candidates.length)];
    if (!apt?.resident) return;
    gm.life.building.security = GameRules.clamp(security - CONFIG.lifeSecurityBurglaryPenalty);
    callBridge('toast', 'Cambriolage cette nuit chez ' + apt.resident.name + ' ! (sécurité de l’immeuble : ' + Math.round(gm.life.building.security) + ')');
    this.quests.spawnSpecial('cambriolage', apt, apt.resident.id);
    sfx.error();
    gm.emit('life');
  }

  /** Visites douteuses la nuit chez les résidents qui dégringolent. */
  private nightShadyVisits(): void {
    const gm = GameManager.instance;
    for (const apt of this.building.apartments) {
      const res = apt.resident;
      if (!res) continue;
      const life = gm.getResidentLife(res.id);
      if (life.shadyVisits <= 0 || gm.getApartmentStatus(apt.index) !== 'present') continue;
      if (Math.random() >= CONFIG.lifeShadyVisitChance) continue;
      if (this.quests.queue.some((p) => p.data.id === 'frequentation_douteuse' && p.apartment === apt)) continue;
      gm.life.building.security = GameRules.clamp(gm.life.building.security - 8);
      this.quests.spawnSpecial('frequentation_douteuse', apt, res.id);
      gm.emit('life');
    }
  }

  /** Changement de jour : score/label de l'immeuble, sécurité, départs volontaires, infestations. */
  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const upkeep = GameRules.buildingUpkeep(gm.commonAreas);
    const avgNoise = LifeRules.avgNoise(gm.life.building.noise);
    let moraleSum = 0;
    let wealthSum = 0;
    let n = 0;
    for (const apt of this.building.apartments) {
      if (!apt.resident || this.isEmptyApt(apt)) continue;
      moraleSum += gm.getMorale(apt.resident.id);
      wealthSum += LifeRules.wealthScore(apt.resident.wealth);
      n++;
    }
    const avgMorale = n ? moraleSum / n : CONFIG.gaugeStart;
    const avgWealth = n ? wealthSum / n : 55;
    const score = LifeRules.buildingScore({
      upkeep,
      security: gm.life.building.security,
      avgNoise,
      avgMorale,
      avgWealth,
      reputation: gm.reputation
    });
    const label = LifeRules.labelForScore(score);
    const prev = gm.life.building.label;
    gm.life.building.score = score;
    gm.life.building.label = label;
    if (label !== prev) {
      callBridge('toast', 'L’immeuble est désormais vu comme : ' + LifeRules.labelText(label) + ' !');
      if (label === 'taudis' || label === 'delabre') sfx.error();
      else sfx.win();
    }
    const noisePenalty = avgNoise > 60 ? avgNoise * CONFIG.lifeSecurityNoisePenalty : 0;
    gm.life.building.security = GameRules.clamp(gm.life.building.security + CONFIG.lifeSecurityRestorePerDay - noisePenalty);
    for (const apt of this.building.apartments) {
      const res = apt.resident;
      if (!res || this.isEmptyApt(apt)) continue;
      if (LifeRules.shouldLeaveForLabel(label, res, gm.getMorale(res.id)) && Math.random() < CONFIG.lifeTaudisLeaveChance) {
        this.onVoluntaryLeave?.(res.id);
      }
    }
    const apts = this.building.apartments;
    const columns = gm.building?.columns || 2;
    if ((label === 'taudis' || label === 'delabre') && Math.random() < CONFIG.lifeInfestOriginChanceTaudis) {
      const candidates = apts.filter(
        (a) => a.resident && !this.isEmptyApt(a) && !gm.getResidentLife(a.resident.id).infested
      );
      const apt = candidates[Math.floor(Math.random() * candidates.length)];
      if (apt) this.startInfestation(apt);
    }
    for (const apt of apts) {
      const res = apt.resident;
      if (!res || !gm.getResidentLife(res.id).infested) continue;
      if (Math.random() >= CONFIG.lifeInfestSpreadChance) continue;
      const neighbors = LifeRules.verticalNeighbors(apt.index, columns, apts.length)
        .map((i) => apts[i])
        .filter((a) => a.resident && !this.isEmptyApt(a) && !gm.getResidentLife(a.resident!.id).infested);
      const target = neighbors[Math.floor(Math.random() * neighbors.length)];
      if (target) this.startInfestation(target);
    }
    gm.emit('life');
    gm.save();
  }

  private startInfestation(apt: Apartment): void {
    const gm = GameManager.instance;
    const res = apt.resident;
    if (!res || this.isEmptyApt(apt)) return;
    gm.setResidentLife(res.id, { ...gm.getResidentLife(res.id), infested: true });
    gm.adjustMorale(res.id, -5);
    const areas = Object.keys(gm.commonAreas);
    if (areas.length) {
      const id = areas.includes('cave') ? 'cave' : areas[0];
      gm.commonAreas[id] = GameRules.clamp(gm.commonAreas[id] - CONFIG.lifeInfestCommonPenalty);
      gm.emit('common');
    }
    callBridge('toast', 'Infestation (rats/cafards) chez ' + res.name + ' !');
    this.quests.spawnSpecial('infestation', apt, res.id);
    sfx.error();
  }

  /** Une quête résolue peut faire cesser une infestation / fréquentation, ou relever la sécurité. */
  onQuestResolved(p: PendingQuest, c: QuestChoice | null): void {
    const gm = GameManager.instance;
    const resId = p.apartment?.resident?.id;
    if (!resId) return;
    if (p.data.id === 'infestation' && c && c.reputation > 0) {
      gm.setResidentLife(resId, { ...gm.getResidentLife(resId), infested: false });
    }
    if (p.data.id === 'frequentation_douteuse' && c && c.reputation > 0) {
      const life = gm.getResidentLife(resId);
      gm.setResidentLife(resId, { ...life, shadyVisits: Math.max(0, life.shadyVisits - 1) });
    }
    if (c && c.reputation > 0 && (p.data.id === 'cambriolage' || p.data.id === 'infestation' || p.data.id === 'frequentation_douteuse')) {
      gm.life.building.security = GameRules.clamp(gm.life.building.security + CONFIG.lifeSecurityQuestResolvedBonus);
      gm.emit('life');
    }
  }
}
