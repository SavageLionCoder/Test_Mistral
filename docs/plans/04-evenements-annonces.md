# Chantier 04 — Événements d'immeuble annoncés à l'avance (J+2)

## Objectif ludique
Donner tout son sens à l'agenda 3 jours en introduisant des **échéances collectives prévisibles** qui forcent le joueur à anticiper son budget, sa propreté et ses créneaux 2 jours à l'avance.

## Spécification technique

### 1. Catalogue de données (`public/data/events.json`)
Créer un fichier JSON léger (6 à 8 événements) avec ce schéma :
```ts
export interface BuildingEventData {
  id: string;
  title: string;
  description: string;
  noticeDays: number; // ex. 2 (annoncé J, exécuté J+2)
  kind: 'inspection' | 'storm' | 'vip' | 'water_cut' | 'audit' | 'festival';
  condition: {
    type: 'commonMin' | 'workLevel' | 'noOverdue' | 'moneyReserve' | 'slotBlock';
    areaId?: string;
    element?: 'escalier' | 'toit' | 'eclairage' | 'cour';
    minValue?: number;
    blockedSlot?: PlanningSlotId;
  };
  success: { money: number; reputation: number; toast: string };
  failure: { money: number; reputation: number; spawnQuests?: string[]; toast: string };
}
```
Exemples concrets à inclure :
1. **Inspection sanitaire** (`noticeDays: 2`) : toutes les parties communes `>= 70` → `+15 F, +6 rép.`, sinon `-15 F, -8 rép.`.
2. **Alerte tempête / coup de vent** (`noticeDays: 2`) : `toit >= 65` ou travaux toit niv. 1+ → `+4 rép.`, sinon dégrade `toit -20` et déclenche `conc_tuiles_vent` + `conc_coupure_courant`.
3. **Visite d'un journaliste Art Déco** (`noticeDays: 2`) : `hall >= 75` et 0 quête en retard → `+12 F, +8 rép.`, sinon `-4 rép.`.
4. **Coupure d'eau municipale** (`noticeDays: 1`) : bloque le créneau `matin` du jour cible pour toute tâche de plomberie/nettoyage (`plombier` / `maintenance`), forçant à planifier autour.
5. **Audit des charges du syndic** (`noticeDays: 2`) : trésorerie `>= 35 F` → subvention `+12 F`, sinon rappel à l'ordre `-5 rép.`.
6. **Fête des voisins dans la cour** (`noticeDays: 2`) : 0 voisin sous `trust -1` → `+1 confiance` à tous et `+5 rép.`, sinon querelle `-4 rép.`.

### 2. Système dédié (`src/systems/BuildingEventSystem.ts` + `src/core/types.ts`)
- Persister `upcomingEvent: { id: string; announcedDay: number; triggerDay: number } | null` et `lastEventDay: number` dans `GameManager` / `SaveData` (optionnel au chargement).
- Dans `onNewDay()` :
  - Si `upcomingEvent` et `gm.day >= upcomingEvent.triggerDay` → évaluer la condition, appliquer `success` ou `failure`, émettre toast + log balance (`event_resolved`), vider `upcomingEvent`.
  - Sinon si `!upcomingEvent && gm.day >= 3 && gm.day - gm.lastEventDay >= 4` → tirer un événement non répété, programmer `triggerDay = gm.day + ev.noticeDays`, afficher un toast d'alerte.
- Exposer `isSlotBlocked(day, slot, quest)` pour le cas *Coupure d'eau*.

### 3. Visibilité UI (`src/ui/PlanningView.ts` + `src/ui/UI.ts`)
- Afficher un **bandeau d'événement annoncé** en haut de l'Agenda (`⏳ Dans 2j · Inspection sanitaire : parties communes ≥ 70`) avec indicateur en temps réel vert/orange (prêt / à préparer).
- Afficher une petite pastille discrète sur le HUD à côté du jour (`J5 · ⛈ J7`).

## Critères d'acceptation & tests
- Nouveau fichier `tests/BuildingEventSystem.test.ts` :
  - programmation à partir de J3 avec cooldown 4 jours ;
  - résolution succès vs échec (incluant spawn de quêtes de crise) ;
  - sauvegarde / rechargement de `upcomingEvent` ;
  - validation du schéma `public/data/events.json` (tous les `spawnQuests` existent).
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
