# Chantier 03 — Contrôle du rythme, Passer la nuit & Échéances lisibles

## Objectif ludique
Éliminer les temps morts nocturnes (00h–06h) et supprimer le stress artificiel pendant la lecture des fiches, tout en rendant les délais des doléances **lisibles en heures de jeu**.

## Constat actuel
- `src/ui/templates.ts` contient déjà `#btn-pause`, `#btn-speed` et `#btn-skip-night`, mais l'ergonomie nocturne et les conditions d'activation méritent d'être fiabilisées.
- `IncidentSystem.update(dt)` incrémente `criticality` en secondes réelles même pendant que le joueur lit une doléance, et aucune heure limite n'est affichée.

## Spécification technique

### 1. Fiabiliser vitesse & Passer la nuit (`src/core/TimeSystem.ts`, `src/core/GameManager.ts`, `src/main.ts`)
- S'appuyer sur `#btn-pause`, `#btn-speed` (`×1 / ×2`) et `#btn-skip-night` existants dans `src/ui/templates.ts`.
- Remettre `timeScale` à `1` automatiquement lors d'un événement critique ou de l'ouverture d'une modale.
- Fiabiliser `TimeSystem.skipNight()`:
  - Autorisé uniquement si l'heure courante est `>= 21` ou `< 6.5` ET qu'aucune quête urgente non planifiée (`urgence >= 2`) n'est en attente.
  - Si l'heure est `>= 21` (avant minuit), déclencher proprement `onNewDay` (bilan de minuit) puis placer l'horloge à `06h50` (`progressAtHour(6.83)`). Si déjà après minuit (`< 6.5`), placer directement à `06h50` sans redéclencher `onNewDay`.

### 2. Retour visuel HUD (`src/ui/UI.ts`, `src/style.css`)
- Sur `#btn-skip-night`, afficher une infobulle claire si bloqué par une urgence en attente, et mettre en surbrillance discrète `#btn-speed` lorsqu'on est en `×2`.

### 3. Pause automatique en lecture (`src/systems/IncidentSystem.ts`, `src/ui/UI.ts`)
- Exposer un flag `gm.readingModal: boolean` mis à `true` à l'ouverture de `SheetView`, `LodgeView` ou `InvestigationView`, et remis à `false` à la fermeture.
- Dans `IncidentSystem.update(dt)`, retourner immédiatement si `gm.readingModal` est `true` (le joueur peut lire et réfléchir sans voir une bulle exploser sous ses yeux).

### 4. Échéances lisibles en heures in-game (`src/core/types.ts`, `src/systems/QuestSystem.ts`, `src/systems/IncidentSystem.ts`, `src/ui/SheetView.ts`)
- Sur `PendingQuest`, calculer à la création `deadlineDay` et `deadlineHour` selon `urgence` et l'heure courante :
  - `urgence 3` : `+6h` in-game (min fin du créneau suivant) ;
  - `urgence 2` : `+12h` in-game ;
  - `urgence 1` : `+24h` in-game (lendemain même heure).
- Dans `IncidentSystem`, dériver `criticality` du ratio `(temps écoulé / durée totale avant deadline)` au lieu d'un compteur arbitraire en secondes, et escalader dès que `(gm.day, nowHour) >= (deadlineDay, deadlineHour)`.
- Afficher dans `SheetView` et `LodgeView` (Standard) un badge clair : `Expire aujourd'hui à 20h` ou `Expire J+1 à 11h`.

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Écrire d’abord les tests de `TimeSystem.skipNight()`, du gel pendant `gm.readingModal` et de l’escalade à `(deadlineDay, deadlineHour)` dans `tests/TimeSystem.test.ts` et `tests/IncidentSystem.test.ts`.
   ```bash
   npx vitest run tests/TimeSystem.test.ts tests/IncidentSystem.test.ts tests/UiCore.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter `skipNight()`, `gm.readingModal`, le calcul `deadlineDay/deadlineHour` et les retours HUD/Sheet jusqu’au vert.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- `tests/TimeSystem.test.ts` : tester `skipNight()` avant minuit (déclenche `onNewDay` 1 seule fois, arrive à ~06h50) et après minuit (ne redéclenche pas `onNewDay`).
- `tests/IncidentSystem.test.ts` : tester gel pendant `gm.readingModal === true` + escalade exacte à l'heure de `deadline`.
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
