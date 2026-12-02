import { GameManager } from '../core/GameManager';
import { callBridge } from '../ui/UiBridge';
import { sfx } from '../audio';
import type { SpecialistKind } from '../core/types';

/** Chantier 16 — micro-événements tactiles & avance rapide intelligente (module <= 250 lignes). */

export interface FastForwardSnapshot {
  day: number;
  urgentCount: number;
  meetingDue: boolean;
  plannedToday: number;
}

export interface FlashEventData {
  id: string;
  title: string;
  description: string;
  choices: { label: string; money: number; reputation: number; result: string }[];
}

export interface ArtisanPromo {
  kind: SpecialistKind;
  day: number;
  startHour: number;
  endHour: number;
}

/** L'avance rapide doit-elle s'arrêter ? (doléance urgente, conseil, fin de tâche, nouveau jour). */
export function shouldStopFastForward(base: FastForwardSnapshot, now: FastForwardSnapshot): boolean {
  if (now.day !== base.day) return true;
  if (now.urgentCount > base.urgentCount) return true;
  if (now.meetingDue && !base.meetingDue) return true;
  if (now.plannedToday < base.plannedToday) return true;
  return false;
}

export interface MidTaskOffer {
  perfectMoney: number;
  perfectReputation: number;
}

/** Imprévu à mi-parcours : au passage des 50 % d'une tâche >= 3h (35 % de chance). */
export function midTaskOffer(prevProgress: number, progress: number, hours: number, rng: () => number): MidTaskOffer | null {
  if (hours < 3) return null;
  if (prevProgress >= 0.5 || progress < 0.5) return null;
  return rng() < 0.35 ? { perfectMoney: 3, perfectReputation: 2 } : null;
}

/** Applique le choix d'une carte éclair et retourne le texte de résultat. */
export function resolveFlash(ev: FlashEventData, choiceIndex: number, gm: GameManager): { money: number; reputation: number; result: string } {
  const c = ev.choices[choiceIndex] ?? ev.choices[0];
  gm.applyDeltas(c.money, c.reputation);
  callBridge('toast', c.result);
  return { money: c.money, reputation: c.reputation, result: c.result };
}

/** Tournée artisan flash : 1× tous les 3 jours maximum, -30 % pendant 2h in-game. */
export function rollPromo(day: number, hourNow: number, lastPromoDay: number, kinds: readonly SpecialistKind[], rng: () => number): ArtisanPromo | null {
  if (day - lastPromoDay < 3) return null;
  if (rng() > 0.35) return null;
  const kind = kinds[Math.floor(rng() * kinds.length)];
  const startHour = Math.min(20, Math.max(7, Math.round(hourNow)));
  return { kind, day, startHour, endHour: startHour + 2 };
}

/** Multiplicateur de coût pour un métier pendant sa promo flash (0.7 = -30 %). */
export function promoDiscount(promo: ArtisanPromo | null, kind: SpecialistKind, day: number, hour: number): number {
  if (!promo || promo.kind !== kind || promo.day !== day) return 1;
  return hour >= promo.startHour && hour < promo.endHour ? 0.7 : 1;
}

/** Salutation quotidienne : une fois par résident et par jour. */
export function canGreet(gm: GameManager, residentId: string, day: number): boolean {
  return (gm.greetedToday[residentId] ?? 0) !== day;
}

export function greet(gm: GameManager, residentId: string, day: number): boolean {
  if (!canGreet(gm, residentId, day)) return false;
  gm.greetedToday[residentId] = day;
  gm.adjustMorale(residentId, 3);
  callBridge('toast', 'Vous prenez des nouvelles : +3 moral. (0h)');
  return true;
}

/** Livreur express : 1×/jour max, seulement pendant un créneau actif. */
export function canSpawnCourier(gm: GameManager, day: number, rng: () => number): boolean {
  if (gm.courierSeenDay === day) return false;
  return rng() < 0.3;
}

export function courierTap(gm: GameManager, day: number): void {
  gm.courierSeenDay = day;
  gm.applyDeltas(2, 0);
  callBridge('toast', 'Colis réceptionné pour un voisin : +2 F de réactivité.');
}

/** Sons contextuels discrets au démarrage/fin de tâche (désactivables via le réglage Sons). */
export function contextSound(category: string | undefined): void {
  if (category === 'plomberie') return sfx.tap();
  if (category === 'bruit') return sfx.newQuest();
  if (category === 'proprete') return sfx.clue();
  if (category === 'mystere') return sfx.clue();
  return sfx.tap();
}

export class LivePulseSystem {
  static instance: LivePulseSystem;
  private ffBase: FastForwardSnapshot | null = null;
  private promo: ArtisanPromo | null = null;
  lastPromoDay = -10;

  constructor() {
    LivePulseSystem.instance = this;
  }

  /** ⏭ Avance rapide ×4 jusqu'au prochain événement notable. */
  requestFastForward(base: FastForwardSnapshot): void {
    this.ffBase = base;
    callBridge('toast', 'Avance rapide : ×4 jusqu\u2019au prochain événement.');
  }

  cancelFastForward(): void {
    this.ffBase = null;
  }

  fastForwardActive(): boolean {
    return this.ffBase !== null;
  }

  /** Retourne true tant que l'avance rapide continue ; stoppe automatiquement sur événement. */
  tick(now: FastForwardSnapshot): boolean {
    if (!this.ffBase) return false;
    if (shouldStopFastForward(this.ffBase, now)) {
      this.ffBase = null;
      callBridge('toast', 'Événement notable : retour en ×1.');
      return false;
    }
    return true;
  }

  /** Tire la promo artisan du jour (appelé au changement de jour). */
  maybeRollPromo(gm: GameManager, hourNow: number, rng: () => number = Math.random): void {
    const kinds: SpecialistKind[] = ['plombier', 'serrurier', 'detective', 'nettoyage', 'electricien'];
    const promo = rollPromo(gm.day, hourNow, this.lastPromoDay, kinds, rng);
    if (promo) {
      this.promo = promo;
      this.lastPromoDay = gm.day;
      const meta = { label: promo.kind };
      callBridge('toast', 'Tournée flash : -30 % sur ' + meta.label + ' pendant 2h (Standard) !');
    }
  }

  activePromo(kind: SpecialistKind, day: number, hour: number): ArtisanPromo | null {
    return promoDiscount(this.promo, kind, day, hour) < 1 ? this.promo : null;
  }

  /** Affiche la mini-modale 2 choix d'une carte éclair (cibles >= 44×44 px). */
  showFlashCard(ev: FlashEventData, gm: GameManager): void {
    const card = document.createElement('div');
    card.className = 'flash-card';
    const title = document.createElement('div');
    title.className = 'flash-card-title';
    title.textContent = ev.title;
    const desc = document.createElement('div');
    desc.className = 'flash-card-desc';
    desc.textContent = ev.description;
    const row = document.createElement('div');
    row.className = 'flash-card-row';
    card.append(title, desc, row);
    for (let i = 0; i < ev.choices.length; i++) {
      const c = ev.choices[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'flash-card-btn';
      btn.textContent = c.label + ' (' + (c.money >= 0 ? '+' : '') + c.money + ' F, ' + (c.reputation >= 0 ? '+' : '') + c.reputation + ' r\u00e9p.)';
      btn.onclick = () => {
        resolveFlash(ev, i, gm);
        sfx.tap();
        card.remove();
      };
      row.appendChild(btn);
    }
    document.body.appendChild(card);
  }
}
