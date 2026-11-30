import { CONFIG } from '../core/GameConfig';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { callBridge } from '../ui/UiBridge';
import type { Building } from '../world/Building';
import { QuestSystem } from './QuestSystem';
import { sfx } from '../audio';
import type { DayPhase } from '../core/TimeSystem';
import type { ResidentData } from '../core/types';

/**
 * États des appartements : present / work (horaire fixe du résident) / vacation (3-5 j) /
 * vacant (un résident hostile est parti : 3-10 j avant l'arrivée d'un nouveau voisin).
 */
export class OccupancySystem {
  pool: ResidentData[] = [];

  constructor(private building: Building, private quests: QuestSystem) {}

  setPool(pool: ResidentData[]): void {
    this.pool = pool;
  }

  /** Au chargement : tous les appartements sont "present". */
  init(): void {
    const gm = GameManager.instance;
    for (const apt of this.building.apartments) {
      if (!gm.apartments[String(apt.index)]) {
        gm.setApartmentStatus(apt.index, apt.resident ? 'present' : 'vacant', apt.resident ? undefined : GameRules.randDays(CONFIG.vacantMinDays, CONFIG.vacantMaxDays));
      }
    }
  }

  /** Transitions d'horaire selon la phase du jour (appelé à chaque frame). */
  updatePhase(phase: DayPhase): void {
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    for (const apt of this.building.apartments) {
      const cur = gm.getApartmentStatus(apt.index);
      if (cur === 'vacant' || cur === 'vacation') continue;
      if (!apt.resident) continue;
      const next = GameRules.statusForSchedule(apt.resident.schedule, phase);
      if (next !== cur) gm.setApartmentStatus(apt.index, next);
    }
  }

  /** Changement de jour : vacances aléatoires, départs (hostile) et arrivées (vacant). */
  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    for (const apt of this.building.apartments) {
      const key = String(apt.index);
      const cur = gm.apartments[key] ?? { status: 'present' as const };
      if (cur.status === 'vacant') {
        const left = (cur.daysLeft ?? 1) - 1;
        if (left <= 0) this.arriveNewResident(apt);
        else gm.setApartmentStatus(apt.index, 'vacant', left);
        continue;
      }
      if (cur.status === 'vacation') {
        const left = (cur.daysLeft ?? 1) - 1;
        if (left <= 0) {
          gm.setApartmentStatus(apt.index, 'present');
          callBridge('toast', (apt.resident?.name ?? 'Le voisin') + ' est rentré de vacances.');
        } else {
          gm.setApartmentStatus(apt.index, 'vacation', left);
        }
        continue;
      }
      if (apt.resident && Math.random() < CONFIG.vacationChance) {
        const days = GameRules.randDays(CONFIG.vacationMinDays, CONFIG.vacationMaxDays);
        gm.setApartmentStatus(apt.index, 'vacation', days);
        this.withdrawPendingQuest(apt, apt.resident.name + ' part en vacances : sa demande en cours est retirée.');
        callBridge('toast', apt.resident.name + ' part en vacances (' + days + ' jours).');
        sfx.newQuest();
        const kind = Math.random() < 0.5 ? 'arroser_plantes' : 'recuperer_courrier';
        this.quests.spawnSpecial(kind, apt, apt.resident.id);
        if (Math.random() < 0.25) this.quests.spawnSpecial('cambriolage', apt, apt.resident.id);
        continue;
      }
      if (apt.resident && gm.getTrust(apt.resident.id) <= CONFIG.hostileMoveOutTrust) {
        this.moveOut(apt);
      }
    }
    gm.save();
  }

  /** Retire la quête en cours d'un voisin qui part (vacances / déménagement). */
  private withdrawPendingQuest(apt: (typeof this.building.apartments)[number], msg: string): void {
    const p = this.quests.queue.find((x) => x.apartment === apt);
    if (!p) return;
    this.quests.finish(p);
    callBridge('toast', msg);
  }

  private moveOut(apt: (typeof this.building.apartments)[number]): void {
    const gm = GameManager.instance;
    const name = apt.resident?.name ?? 'Le voisin';
    const days = GameRules.randDays(CONFIG.vacantMinDays, CONFIG.vacantMaxDays);
    this.withdrawPendingQuest(apt, name + ' a quitté l\u2019immeuble : sa demande en cours est retirée.');
    gm.setApartmentStatus(apt.index, 'vacant', days);
    callBridge('toast', name + ' a quitté l\u2019immeuble ! Appartement à louer (' + days + ' jours).');
    sfx.error();
  }

  private arriveNewResident(apt: (typeof this.building.apartments)[number]): void {
    const gm = GameManager.instance;
    const used = new Set(gm.residents.map((r) => r.id));
    const candidates = this.pool.filter((r) => !used.has(r.id));
    const pick = candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : undefined;
    if (!pick) {
      gm.setApartmentStatus(apt.index, 'present');
      return;
    }
    const resident: ResidentData = { ...pick, apartment: apt.index };
    gm.residents.push(resident);
    apt.resident = resident;
    gm.setApartmentStatus(apt.index, 'present');
    gm.save();
    callBridge('toast', '\ud83c\udfe0 ' + resident.name + ' emménage dans l\u2019appartement ' + this.building.labelOf(apt) + ' !');
    sfx.win();
    this.quests.spawnSpecial('visite_appartement', apt, resident.id);
    const personal = gm.poolResidentQuests.filter((q) => q.residentId === resident.id);
    if (personal.length) this.quests.spawnQuest(personal[Math.floor(Math.random() * personal.length)]);
  }
}
