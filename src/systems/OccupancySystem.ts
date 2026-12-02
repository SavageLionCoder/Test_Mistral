import { CONFIG } from '../core/GameConfig';
import { BalanceRules } from '../core/BalanceRules';
import { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import { LifeRules } from '../core/LifeRules';
import { LodgeUpgrades } from '../core/LodgeUpgrades';
import { callBridge } from '../ui/UiBridge';
import type { Building } from '../world/Building';
import { QuestSystem } from './QuestSystem';
import { sfx } from '../audio';
import { vacationAlly } from '../core/AllianceRules';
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
      const locked = !GameRules.isFloorUnlocked(gm.buildingLevel, apt.floor);
      if (!gm.apartments[String(apt.index)]) {
        if (locked) gm.setApartmentStatus(apt.index, 'locked');
        else gm.setApartmentStatus(apt.index, apt.resident ? 'present' : 'vacant', apt.resident ? undefined : GameRules.randDays(CONFIG.vacantMinDays, CONFIG.vacantMaxDays));
      } else if (locked && gm.getApartmentStatus(apt.index) !== 'locked') {
        gm.setApartmentStatus(apt.index, 'locked');
      }
      this.syncResidentVisual(apt);
    }
  }

  /** Réattache les résidents installés (reprise de sauvegarde) aux appartements 3D. */
  async syncResidents(): Promise<void> {
    const gm = GameManager.instance;
    for (const apt of this.building.apartments) {
      const want = gm.residents.find((r) => r.apartment === apt.index) ?? null;
      if ((apt.resident?.id ?? null) !== (want?.id ?? null)) {
        await apt.setResident(want);
      }
    }
  }

  /** Transitions d'horaire selon la phase du jour (appelé à chaque frame). */
  updatePhase(phase: DayPhase): void {
    const gm = GameManager.instance;
    if (gm.paused || gm.gameOver) return;
    for (const apt of this.building.apartments) {
      const cur = gm.getApartmentStatus(apt.index);
      if (cur === 'locked') {
        this.syncResidentVisual(apt);
        continue;
      }
      if (cur !== 'vacant' && cur !== 'vacation' && apt.resident) {
        const next = GameRules.statusForSchedule(apt.resident.schedule, phase);
        if (next !== cur) gm.setApartmentStatus(apt.index, next);
      }
      this.syncResidentVisual(apt);
    }
  }

  /** Un résident absent (vacances, vacant, verrouillé) est masqué ; s'il a une doléance active (et n'est pas en vacances), il reste visible dans son appartement. */
  private syncResidentVisual(apt: (typeof this.building.apartments)[number]): void {
    const status = GameManager.instance.getApartmentStatus(apt.index);
    const awayLong = status === 'vacant' || status === 'vacation' || status === 'locked';
    const presentInRoom = !awayLong && (status === 'present' || !!apt.activeQuest);
    apt.setResidentPresent(presentInRoom);
    apt.setVacantVisual(status === 'vacant' || status === 'locked');
  }

  /** Changement de jour : vacances aléatoires (plafonnées selon le nombre de locataires), départs (hostile) et arrivées (vacant). */
  onNewDay(): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const occupiedCount = this.building.apartments.filter((a) => {
      const st = gm.getApartmentStatus(a.index);
      return !!a.resident && st !== 'locked' && st !== 'vacant';
    }).length;
    const maxVac = BalanceRules.maxVacationsAllowed(occupiedCount);
    let vacCount = this.building.apartments.filter((a) => gm.getApartmentStatus(a.index) === 'vacation').length;
    for (const apt of this.building.apartments) {
      const key = String(apt.index);
      const cur = gm.apartments[key] ?? { status: 'present' as const };
      if (cur.status === 'locked') continue;
      if (cur.status === 'vacant') {
        // Chantier 07 — casting d'emménagement : 2 dossiers proposés au joueur.
        const offer = gm.pendingCandidates[key];
        if (offer) {
          if (gm.day - offer.offerDay >= 2) {
            callBridge('toast', 'Le syndic tranche : un candidat s\u2019installe à l\u2019appartement ' + this.building.labelOf(apt) + '.');
            this.installCandidate(apt.index, offer.ids[0]);
          }
          continue;
        }
        const left = (cur.daysLeft ?? 1) - 1;
        if (left <= 0) this.offerCandidates(apt);
        else gm.setApartmentStatus(apt.index, 'vacant', left);
        continue;
      }
      if (cur.status === 'vacation') {
        const left = (cur.daysLeft ?? 1) - 1;
        if (left <= 0) {
          gm.setApartmentStatus(apt.index, 'present');
          vacCount = Math.max(0, vacCount - 1);
          callBridge('toast', (apt.resident?.name ?? 'Le voisin') + ' est rentré de vacances.');
        } else {
          gm.setApartmentStatus(apt.index, 'vacation', left);
        }
        continue;
      }
      if (apt.resident && vacCount < maxVac && Math.random() < CONFIG.vacationChance) {
        const days = GameRules.randDays(CONFIG.vacationMinDays, CONFIG.vacationMaxDays);
        gm.setApartmentStatus(apt.index, 'vacation', days);
        vacCount++;
        this.withdrawPendingQuest(apt, apt.resident.name + ' part en vacances : sa demande en cours est retirée.');
        this.syncResidentVisual(apt);
        callBridge('toast', apt.resident.name + ' part en vacances (' + days + ' jours).');
        sfx.newQuest();
        const kind = Math.random() < 0.5 ? 'arroser_plantes' : 'recuperer_courrier';
        // Chantier 17 — entraide vacances : un alli\u00e9 >= 2 pr\u00e9sent \u00e9vite la corv\u00e9e plantes/courrier.
        const ally = vacationAlly(gm.alliances, gm.residents, apt.resident.id, gm.residents.filter((r) => gm.getApartmentStatus(r.apartment) !== 'vacation').map((r) => r.id));
        if (ally) {
          callBridge('toast', ally.name + ' s\u2019occupe des plantes et du courrier de ' + apt.resident.name + ' (entraide d\u2019alli\u00e9s).');
        } else {
          this.quests.spawnSpecial(kind, apt, apt.resident.id);
        }
        if (Math.random() < 0.25 && !LodgeUpgrades.hasUpgrade(gm.lodgeUpgrades, 'boites_blindees')) this.quests.spawnSpecial('cambriolage', apt, apt.resident.id);
        continue;
      }
      if (apt.resident && gm.getMorale(apt.resident.id) <= 0) {
        this.onMoraleZero(apt.resident.id);
        continue;
      }
      if (apt.resident && gm.getTrust(apt.resident.id) <= CONFIG.hostileMoveOutTrust) {
        this.moveOut(apt);
      }
    }
    this.driftLikedTowardBaseline();
    for (const apt of this.building.apartments) this.syncResidentVisual(apt);
    gm.save();
  }

  /** Moral à 0 : le voisin déménage immédiatement (appartement vacant à louer). */
  onMoraleZero(residentId: string): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const apt = this.building.apartments.find((a) => a.resident?.id === residentId);
    const status = apt ? gm.getApartmentStatus(apt.index) : 'vacant';
    if (!apt || status === 'vacant' || status === 'locked') return;
    const name = apt.resident?.name ?? 'Le voisin';
    this.depart(apt, 'a quitté l\u2019immeuble (moral à 0)', name + ' a quitté l\u2019immeuble (moral à 0) ! Appartement à louer');
  }

  /** Exclusion votée au conseil syndical (aimé à 0) : le voisin quitte l'immeuble. */
  excludeResident(residentId: string): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const apt = this.building.apartments.find((a) => a.resident?.id === residentId);
    const status = apt ? gm.getApartmentStatus(apt.index) : 'vacant';
    if (!apt || status === 'vacant' || status === 'locked') return;
    const name = apt.resident?.name ?? 'Le voisin';
    this.depart(apt, 'a été exclu par le conseil syndical', name + ' a été exclu par le conseil syndical ! Appartement à louer');
  }

  /** Départ volontaire d'un bon citoyen quand l'immeuble est un taudis (simulateur de vie). */
  voluntaryDepart(residentId: string): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const apt = this.building.apartments.find((a) => a.resident?.id === residentId);
    const status = apt ? gm.getApartmentStatus(apt.index) : 'vacant';
    if (!apt || status === 'vacant' || status === 'locked') return;
    const name = apt.resident?.name ?? 'Le voisin';
    this.depart(apt, 'a quitté l’immeuble (trop dégradé)', name + ' a quitté l’immeuble : il ne supporte plus le taudis ! Appartement à louer');
  }

  /** Chaque jour, la jauge "aimé" dérive vers sa baseline sociale (affinités + alliances). */
  /**
   * L'immeuble monte de niveau : ouvre les appartements des étages nouvellement débloqués.
   * Le résident nommé de l'étage (residents.json) s'y installe ; sinon l'appartement passe
   * "vacant" et un nouveau voisin du pool y emménagera bientôt.
   */
  applyUnlockedFloors(level: number): void {
    const gm = GameManager.instance;
    if (gm.gameOver) return;
    const floorsUnlocked = new Set<number>();
    for (const apt of this.building.apartments) {
      if (gm.getApartmentStatus(apt.index) !== 'locked') continue;
      if (!GameRules.isFloorUnlocked(level, apt.floor)) continue;
      floorsUnlocked.add(apt.floor);
      const named = (gm.allResidents ?? []).find(
        (r) => r.apartment === apt.index && !gm.residents.some((x) => x.id === r.id)
      );
      if (named) {
        gm.residents.push({ ...named });
        apt.resident = named;
        void apt.setResident(named);
        gm.setApartmentStatus(apt.index, 'present');
        callBridge('toast', named.name + ' emménage au ' + GameRules.floorLabel(apt.floor) + ' (appartement ' + this.building.labelOf(apt) + ') !');
        sfx.win();
        this.quests.spawnSpecial('visite_appartement', apt, named.id);
        const personal = GameRules.poolQuests(gm.quests).filter((q) => q.residentId === named.id);
        if (personal.length) this.quests.spawnQuest(personal[Math.floor(Math.random() * personal.length)]);
      } else {
        const days = GameRules.randDays(CONFIG.unlockArrivalMinDays, CONFIG.unlockArrivalMaxDays);
        gm.setApartmentStatus(apt.index, 'vacant', days);
      }
      this.syncResidentVisual(apt);
    }
    for (const fl of floorsUnlocked) {
      callBridge('toast', GameRules.floorLabel(fl) + ' débloqué (niveau ' + level + ') : de nouveaux voisins vont s\u2019installer !');
    }
    if (floorsUnlocked.size) {
      gm.save();
      gm.emit('occupancy');
    }
  }

  private driftLikedTowardBaseline(): void {
    const gm = GameManager.instance;
    const columns = gm.building?.columns || 2;
    for (const apt of this.building.apartments) {
      if (!apt.resident) continue;
      const status = gm.getApartmentStatus(apt.index);
      if (status === 'vacant' || status === 'locked') continue;
      const others = gm.residents.filter((r) => r.id !== apt.resident!.id);
      const baseline = GameRules.socialBaseline(apt.resident, others, gm.alliances, columns);
      const drift = GameRules.socialDriftDelta(gm.getLiked(apt.resident.id), baseline);
      if (drift !== 0) gm.adjustLiked(apt.resident.id, drift);
    }
  }

  /** Retire la quête en cours d'un voisin qui part (vacances / déménagement). */
  private withdrawPendingQuest(apt: (typeof this.building.apartments)[number], msg: string): void {
    const p = this.quests.queue.find((x) => x.apartment === apt);
    if (!p) return;
    this.quests.finish(p);
    callBridge('toast', msg);
  }

  private moveOut(apt: (typeof this.building.apartments)[number]): void {
    const name = apt.resident?.name ?? 'Le voisin';
    this.depart(apt, 'a quitté l\u2019immeuble', name + ' a quitté l\u2019immeuble ! Appartement à louer');
  }

  /** Départ définitif : quête en cours retirée, appartement vacant à louer, résident masqué en 3D. */
  private depart(apt: (typeof this.building.apartments)[number], reason: string, toast: string): void {
    const gm = GameManager.instance;
    const name = apt.resident?.name ?? 'Le voisin';
    const days = GameRules.randDays(CONFIG.vacantMinDays, CONFIG.vacantMaxDays);
    this.withdrawPendingQuest(apt, name + ' ' + reason + ' : sa demande en cours est retirée.');
    gm.setApartmentStatus(apt.index, 'vacant', days);
    callBridge('toast', toast + ' (' + days + ' jours).');
    sfx.error();
    this.syncResidentVisual(apt);
    gm.save();
  }

  /**
   * Chantier 07 — fin de vacance : 2 dossiers de candidats tirés du vivier,
   * le joueur choisit (ou le syndic tranche après 2 jours).
   */
  offerCandidates(apt: (typeof this.building.apartments)[number]): void {
    const gm = GameManager.instance;
    const used = new Set(gm.residents.map((r) => r.id));
    const candidates = LifeRules.poolCandidatesForLabel(
      gm.life.building.label,
      this.pool.filter((r) => !used.has(r.id))
    );
    if (candidates.length < 1) {
      gm.setApartmentStatus(apt.index, 'present');
      return;
    }
    const shuffled = [...candidates].sort(() => Math.random() - 0.5);
    const ids = shuffled.slice(0, Math.min(2, shuffled.length)).map((r) => r.id);
    gm.pendingCandidates[String(apt.index)] = { ids, offerDay: gm.day };
    gm.emit('occupancy');
    gm.save();
    callBridge('toast', 'Dossier d\u2019emménagement · Appartement ' + this.building.labelOf(apt) + ' : 2 candidats à départager (onglet Immeuble).');
    sfx.newQuest();
  }

  /** Installe le candidat choisi à l'appartement exact (mise à jour 3D incluse). */
  installCandidate(aptIndex: number, residentId: string): boolean {
    const gm = GameManager.instance;
    const apt = this.building.apartments.find((a) => a.index === aptIndex);
    const res = this.pool.find((r) => r.id === residentId) ?? (gm.allResidents ?? []).find((r) => r.id === residentId);
    delete gm.pendingCandidates[String(aptIndex)];
    if (!apt || !res) {
      if (apt) gm.setApartmentStatus(apt.index, 'present');
      return false;
    }
    const resident: ResidentData = { ...res, apartment: apt.index };
    gm.residents.push(resident);
    // Chantier 08 — samovar & salon d'accueil : +1 confiance de départ au nouveau locataire.
    if (LodgeUpgrades.hasUpgrade(gm.lodgeUpgrades, 'salon_the')) gm.adjustTrust(resident.id, 1);
    apt.resident = resident;
    void apt.setResident(resident);
    gm.setApartmentStatus(apt.index, 'present');
    this.syncResidentVisual(apt);
    gm.emit('occupancy');
    gm.save();
    callBridge('toast', resident.name + ' emménage dans l\u2019appartement ' + this.building.labelOf(apt) + ' !');
    sfx.win();
    this.quests.spawnSpecial('visite_appartement', apt, resident.id);
    const personal = gm.poolResidentQuests.filter((q) => q.residentId === resident.id);
    if (personal.length) this.quests.spawnQuest(personal[Math.floor(Math.random() * personal.length)]);
    return true;
  }
}
