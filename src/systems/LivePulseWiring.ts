import { GameManager } from '../core/GameManager';
import { sfx } from '../audio';
import type { Apartment } from '../world/Apartment';
import type { Building } from '../world/Building';
import type { PendingQuest } from './QuestSystem';
import type { SpecialistKind } from '../core/types';
import type { QuestSystem } from './QuestSystem';
import type { CouncilSystem } from './CouncilSystem';

/** Fabrique de câblage (main.ts reste sous la limite de 700 lignes). */
export function createPulseWiring(deps: {
  gm: GameManager;
  building: Building;
  flashEvents: FlashEventData[];
  quests: QuestSystem;
  council: CouncilSystem;
  refreshStandard: () => void;
}): PulseWiring {
  return new PulseWiring({
    gm: deps.gm,
    building: deps.building,
    flashEvents: deps.flashEvents,
    urgentCount: () => deps.quests.queue.filter((p) => (p.data.urgence ?? 1) >= 3).length,
    meetingDue: () => deps.council.isMeetingDue(),
    plannedToday: () => deps.gm.schedule.filter((e) => e.day === deps.gm.day).length,
    refreshStandard: deps.refreshStandard
  });
}

import {
  LivePulseSystem,
  canGreet,
  canSpawnCourier,
  contextSound,
  courierTap,
  greet,
  promoDiscount,
  type FastForwardSnapshot,
  type FlashEventData
} from './LivePulseSystem';

export interface PulseWiringDeps {
  gm: GameManager;
  building: Building;
  flashEvents: FlashEventData[];
  urgentCount: () => number;
  meetingDue: () => boolean;
  plannedToday: () => number;
  refreshStandard: () => void;
}

/** Chantier 16 — c\u00e2blage du pouls en direct : \u23ed, cartes \u00e9clair, promo artisan, livreur, salutations, pion concierge. */
export class PulseWiring {
  readonly pulse: LivePulseSystem;
  private readonly gm: GameManager;
  private readonly building: Building;
  private readonly flashEvents: FlashEventData[];
  private readonly urgentCount: () => number;
  private readonly meetingDue: () => boolean;
  private readonly plannedToday: () => number;
  private readonly refreshStandard: () => void;
  private lastFlashDay = -3;
  private lastQueueLen = 0;
  private courierEl: HTMLElement | null = null;

  constructor(deps: PulseWiringDeps) {
    this.pulse = new LivePulseSystem();
    this.gm = deps.gm;
    this.building = deps.building;
    this.flashEvents = deps.flashEvents;
    this.urgentCount = deps.urgentCount;
    this.meetingDue = deps.meetingDue;
    this.plannedToday = deps.plannedToday;
    this.refreshStandard = deps.refreshStandard;
  }

  snapshot(): FastForwardSnapshot {
    return {
      day: this.gm.day,
      urgentCount: this.urgentCount(),
      meetingDue: this.meetingDue(),
      plannedToday: this.plannedToday()
    };
  }

  toggleFastForward(): void {
    if (this.pulse.fastForwardActive()) {
      this.pulse.cancelFastForward();
    } else {
      this.pulse.requestFastForward(this.snapshot());
    }
    sfx.tap();
  }

  /** Vitesse effective : \u00d74 tant que l'avance rapide intelligente est active. */
  speedNow(base: number): number {
    return this.pulse.fastForwardActive() ? 4 : base;
  }

  /** \u00c0 chaque frame : stoppe l'avance rapide sur \u00e9v\u00e9nement, son contextuel au spawn d'une dol\u00e9ance. */
  frameTick(queue: PendingQuest[]): void {
    this.pulse.tick(this.snapshot());
    if (queue.length > this.lastQueueLen && queue.length > 0) {
      contextSound(queue[queue.length - 1]?.data.category);
    }
    this.lastQueueLen = queue.length;
  }

  /** \u00c0 chaque changement de jour : promo artisan, carte \u00e9clair 1\u00d7/2 jours, livreur remis \u00e0 z\u00e9ro. */
  onDayChange(hourNow: number): void {
    this.gm.hourNow = hourNow;
    this.pulse.maybeRollPromo(this.gm, hourNow);
    if (this.gm.day - this.lastFlashDay >= 2 && this.flashEvents.length && !this.gm.gameOver) {
      const ev = this.flashEvents[Math.floor(Math.random() * this.flashEvents.length)];
      this.pulse.showFlashCard(ev, this.gm);
      this.lastFlashDay = this.gm.day;
    }
    this.refreshStandard();
  }

  /** Co\u00fbt d'appel d'un sp\u00e9cialiste apr\u00e8s promo flash \u00e9ventuelle. */
  discountedCost(kind: SpecialistKind, cost: number): number {
    return Math.ceil(cost * promoDiscount(this.pulse.activePromo(kind, this.gm.day, this.gm.hourNow), kind, this.gm.day, this.gm.hourNow));
  }

  /** Suffixe de badge dor\u00e9 pour le m\u00e9tier en promo flash (Standard). */
  promoSuffix(kind: SpecialistKind): string {
    return this.pulse.activePromo(kind, this.gm.day, this.gm.hourNow) ? ' \u00b7 -30 % flash !' : '';
  }

  /** Livreur express : badge pulse 15 s devant la porte (1 tap = +2 F), 1\u00d7/jour pendant un cr\u00e9neau actif. */
  maybeCourier(activeSlot: boolean): void {
    if (!activeSlot || this.courierEl || this.gm.courierSeenDay === this.gm.day) return;
    if (!canSpawnCourier(this.gm, this.gm.day, Math.random)) return;
    const el = document.createElement('button');
    el.type = 'button';
    el.id = 'courier-badge';
    el.className = 'courier-badge';
    el.textContent = '\ud83d\udce6 Livreur';
    el.onclick = () => { courierTap(this.gm, this.gm.day); sfx.tap(); el.remove(); this.courierEl = null; };
    document.body.appendChild(el);
    this.courierEl = el;
    window.setTimeout(() => { el.remove(); if (this.courierEl === el) this.courierEl = null; }, 15000);
  }

  /** Salutation quotidienne sur un appartement occup\u00e9 sans qu\u00eate en attente. */
  tryGreet(residentId: string, hasPendingQuest: boolean): boolean {
    if (hasPendingQuest) return false;
    if (!canGreet(this.gm, residentId, this.gm.day)) return false;
    return greet(this.gm, residentId, this.gm.day);
  }

  /** Pion concierge : se positionne sur la t\u00e2che planifi\u00e9e qui s'ex\u00e9cute, sinon revient au hall. */
  onSlotFired(apt: Apartment | null): void {
    this.building.placeConcierge(apt);
  }
}
