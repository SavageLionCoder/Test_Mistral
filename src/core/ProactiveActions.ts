import { GameManager } from './GameManager';
import { GameRules } from './GameRules';
import { callBridge } from '../ui/UiBridge';
import type { QuestChoice, QuestData } from './types';
import { mediationTargets } from './AllianceRules';

export interface ProactiveActionDef {
  id: string;
  label: string;
  cost: number;
  hours: number;
  description: string;
}

/**
 * Actions proactives du concierge (chantier 05) : initiables par le joueur,
 * planifiées dans l'agenda (même budget d'heures), max 1 à la fois.
 */
export const PROACTIVE_ACTIONS: ProactiveActionDef[] = [
  {
    id: 'proactive_cafe',
    label: 'Café avec un voisin',
    cost: -2,
    hours: 1,
    description: '+1 confiance, +10 moral au voisin le plus fragilisé ; révèle un indice si un mystère est actif.'
  },
  {
    id: 'proactive_inspect',
    label: 'Inspection préventive',
    cost: 0,
    hours: 1,
    description: '+15 sur la zone la plus dégradée ; risque de panne technique réduit de 50 % le lendemain.'
  },
  {
    id: 'proactive_devis',
    label: 'N\u00e9gocier un devis artisan',
    cost: 0,
    hours: 1,
    description: 'Bon -30 % sur le prochain appel de sp\u00e9cialiste (3 jours).'
  },
  {
    id: 'proactive_mediation',
    label: 'M\u00e9diation sur le palier',
    cost: 0,
    hours: 2,
    description: 'Apaise une Guerre froide entre deux rivaux : leur lien remonte de +2. (Chantier 17)'
  }
];

export function proactiveActionDef(id: string): ProactiveActionDef | undefined {
  return PROACTIVE_ACTIONS.find((a) => a.id === id);
}

/** Quête factice (pour l'affichage des entrées planifiées) d'une action proactive. */
export function proactiveQuestData(id: string): QuestData {
  const def = proactiveActionDef(id);
  return {
    id,
    title: def?.label ?? id,
    description: def?.description ?? '',
    residentId: '',
    mystery: false,
    caseId: '',
    choices: []
  };
}

/** Bricoleur niv. 2 : -1h sur toute tâche bricolage de 2h+ (plancher 1h). */
export function adjustedHours(q: QuestData, c: QuestChoice | undefined | null, bricolageLevel: number): number {
  const base = c ? GameRules.choiceHours(q, c) : GameRules.questHours(q);
  if ((q.xpTrack ?? 'bricolage') !== 'bricolage' || bricolageLevel < 2 || base < 2) return base;
  return Math.max(1, base - 1);
}

/** Applique l'effet d'une action proactive à l'heure de son créneau. */
export function executeProactive(id: string): boolean {
  const gm = GameManager.instance;
  const def = proactiveActionDef(id);
  if (!def) return false;
  if (id === 'proactive_cafe') {
    const target = [...gm.residents].sort((a, b) => gm.getMorale(a.id) - gm.getMorale(b.id))[0];
    if (target) {
      gm.adjustTrust(target.id, 1);
      gm.adjustMorale(target.id, 10);
      callBridge('toast', 'Café avec ' + target.name + ' : +1 confiance, +10 moral.');
      const mystery = gm.quests.find((q) => q.mystery && gm.cases.some((c) => c.questId === q.id));
      const mcase = mystery ? gm.cases.find((c) => c.questId === mystery.id) : undefined;
      if (mystery && mcase?.clue) {
        gm.addClue(mcase.clue);
        callBridge('toast', 'Au fil de la conversation, un indice émerge…');
      } else if (target && gm.getMorale(target.id) < 35) {
        callBridge('toast', target.name + ' semblait proche du départ : il est rassuré.');
      }
    }
    gm.applyDeltas(def.cost, 0);
  } else if (id === 'proactive_inspect') {
    const entries = Object.entries(gm.commonAreas);
    if (entries.length) {
      const [worst] = entries.sort((a, b) => a[1] - b[1])[0];
      gm.commonAreas[worst] = GameRules.clamp(gm.commonAreas[worst] + 15);
      gm.emit('occupancy');
      callBridge('toast', 'Inspection préventive : ' + worst + ' +15. Risques de panne réduits demain (-50 %).');
    }
    gm.preventiveShieldDay = gm.day + 1;
  } else if (id === 'proactive_devis') {
    gm.specialistDiscountUntilDay = gm.day + 3;
    callBridge('toast', 'Devis négocié : -30 % sur le prochain spécialiste (3 jours).');
  } else if (id === 'proactive_mediation') {
    // Chantier 17 — médiation : remonte de +2 le lien de la pire Guerre froide.
    const targets = mediationTargets(gm.alliances, gm.residents);
    if (targets.length) {
      const [a, b] = targets[0];
      gm.adjustAlliance(a, b, 2);
      const ra = gm.residents.find((r) => r.id === a);
      const rb = gm.residents.find((r) => r.id === b);
      callBridge('toast', 'Médiation sur le palier : ' + (ra?.name ?? a) + ' et ' + (rb?.name ?? b) + ' se parlent à nouveau (+2 lien).');
    } else {
      callBridge('toast', 'Aucune guerre froide à médiater pour le moment.');
      return true;
    }
  }
  gm.save();
  return true;
}
