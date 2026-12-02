# Chantier 02 — Tactique d'agenda : Synergies, Double des clés & Heures sup

## Objectif ludique
Faire de l'agenda 3 jours un **vrai puzzle tactique** où l'ordre et le regroupement des tâches créent des gains concrets, et où la confiance des locataires débloque de la souplesse opérationnelle.

## Constat actuel
- `ScheduleSystem` et `BalanceRules` gèrent déjà la fenêtre 3 jours (`planningDays: 2`) et la planification sur le créneau en cours (`resolveAtHour`).
- En revanche, tous les créneaux sont équivalents : l'étage, la présence réelle du locataire et le dépassement d'horaire n'ont aucun effet.

## Spécification technique

### 1. Règles pures dans `src/core/BalanceRules.ts` (ou `src/core/ScheduleTactics.ts`)
Ajouter 3 mécaniques pures testables unitairement :

1. **Tournée optimisée (synergie d'étage / zone commune)** :
   - Fonction `slotSynergyBonus(schedule, day, slot, quest, building)`:
     - Si le créneau contient déjà au moins une tâche sur le **même étage** (`apt.floor`) ou dans les **parties communes** (`!apt`), la nouvelle tâche gagne le bonus `tournée` : **-1h sur sa durée effective** (plancher `1h`) OU, si déjà `1h`, `+2 F` et `+1 rép.` à la résolution.
   - Stocker `synergy?: boolean` sur `ScheduledEntry` (`src/core/types.ts`).

2. **Double des clés (présence réelle du locataire)** :
   - Un locataire avec `schedule: 'day'` est absent sur `matin` (7h–11h) et `aprem` (13h–17h) ; un locataire `night` est absent sur `soir` (19h–21h).
   - Règle `canAccessApartmentInSlot(resident, trust, slot)`:
     - Autorisé si le résident est présent sur ce créneau **OU** si `trust >= 2` (*« Double des clés confié »*).
     - Les tâches parties communes (`!apt`) et urgences `urgence >= 3` restent toujours accessibles.
   - Dans `PlanningView`, marquer les créneaux inaccessibles avec un picto cadenas + infobulle `Absent (confiance 2 requise pour le double des clés)`.

3. **Heures supplémentaires (dépassement contrôlé)** :
   - Si un créneau manque de `1h` exactement (`effectiveRemaining === hours - 1`, max 1 heure sup par créneau), autoriser la planification en mode `overtime: true` sur `ScheduledEntry`.
   - Conséquence : le lendemain (`day + 1`), la capacité du créneau `matin` est réduite de `1h` (`gm.overtimePenaltyDays: number[]` persisté dans `SaveData`).

### 2. Intégration systèmes & UI
- `src/systems/ScheduleSystem.ts` : appliquer la durée réduite par synergie, vérifier `canAccessApartmentInSlot`, enregistrer `overtime` et le malus du lendemain.
- `src/ui/PlanningView.ts` :
  - afficher `⚡ Tournée (-1h)` / `⚡ Tournée (+2 F)` au survol/mode pick sur les cellules éligibles ;
  - distinguer visuellement un créneau *Heures sup* (bordure ambre + label `+1h sup → Matin J+1 -1h`) ;
  - afficher le verrou *Absent* quand le résident n'est pas là et `trust < 2`.

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Ajouter les tests de synergie d’étage, *Double des clés* (`trust >= 2`) et *Heures sup* (`overtimePenaltyDays`) dans `tests/BalanceRules.test.ts` et `tests/Planning.test.ts`, puis vérifier qu’ils échouent.
   ```bash
   npx vitest run tests/BalanceRules.test.ts tests/Planning.test.ts tests/UiLodge.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter les règles pures dans `BalanceRules.ts`/`ScheduleTactics.ts`, les brancher dans `ScheduleSystem.ts` puis afficher les badges/verrous dans `PlanningView.ts`.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Étendre `tests/BalanceRules.test.ts` et `tests/Planning.test.ts` :
  - 2 tâches au même étage sur le même créneau déclenchent la synergie ;
  - résident `day` bloqué sur `matin` si `trust < 2`, débloqué dès `trust >= 2` ;
  - planification en heures sup réussit à `remaining = hours - 1` et réduit `matin` du jour suivant de `1h`.
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
