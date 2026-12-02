# Chantier 09 — Titres de fin de saison, Bilan de Prestige & Scénarios d'immeubles

## Objectif ludique
Donner un **vrai sentiment d'accomplissement en fin de partie** (identité de joueur, score comparé) et une **forte rejouabilité** grâce à des scénarios d'immeubles aux règles contrastées.

## Constat actuel
- `GameRules.medal(day)` ne regarde que le nombre de jours survécus (`🥉 3j`, `🥈 5j`, `🥇 10j`) et l'écran `gameover` n'offre qu'un simple *Rejouer*.
- Toutes les parties démarrent avec les mêmes constantes (`startMoney: 32`, `startReputation: 40`, même rythme de quêtes).

## Spécification technique

### 1. Scénarios d'immeubles (`public/data/scenarios.json` + `src/core/ScenarioRules.ts`)
Créer 4 scénarios sélectionnables sur `TitleScreen` (le 1er débloqué par défaut, les suivants débloqués en atteignant certains jalons — ou accessibles directement avec badge de difficulté) :

| ID | Nom | Difficulté | Modificateurs concrets |
|---|---|---|---|
| `lilas_classic` | Résidence Les Lilas | Normal | Règles standard (expérience de référence) |
| `copro_faillite` | Copro en faillite | Difficile | `startMoney: 14`, `dailyUpkeep: +2`, loyers `+1 F`, conseil tous les `2j` |
| `artistes_nuit` | Maison des Artistes | Moyen | 60 % de résidents `night`, créneau **Soir** étendu à `3h` (19h–22h), +30 % conflits `involves`, pourboires `+1 F` |
| `grand_standing` | Palais Haussmann | Expert | `startMoney: 45`, `startReputation: 50`, mais malus refus/escalade `×1.5` et exigence propreté `≥ 75` pour monter de niveau |

- Persister `scenarioId: string` dans `GameManager` / `SaveData` (défaut `'lilas_classic'`).
- Appliquer les modificateurs via un helper pur `ScenarioRules.applyOverrides(baseConfig, scenarioId)` lu au démarrage d'une partie.

### 2. Titres de Prestige & Bilan de fin de saison (`src/core/PrestigeRules.ts` + `src/ui/OverlaysView.ts`)
- Définir une **Victoire de Saison** à l'atteinte du **Niveau 5** (avec bouton **« Continuer en mode Sans Fin »** OU **« Terminer la saison »**), tout en affichant aussi le bilan en cas de défaite (`gameover`).
- Calculer un **Titre de Concierge** à partir des statistiques de la partie (`src/core/PrestigeRules.ts`) :
  - *Détective de la Loge* (`investigationsResolved >= 3` et taux de réussite ≥ 75 %),
  - *Éminence Grise* (`council.owned.length >= 4` et confiance moyenne ≥ 1.5),
  - *Mécène de la Résidence* (`money >= 90` et 0 crédit non remboursé),
  - *Main d'Or* (`bricolage` niv. ≥ 2 et ≥ 8 tâches d'entretien),
  - *Ange Gardien* (0 refus, 0 escalade sur au moins 5 jours),
  - *Concierge des Lilas* (titre par défaut).
- Calculer un **Score de Prestige** (`jours × 10 + réputation × 2 + niveau × 50 + quêtes × 8 + enquêtes × 25 - escalades × 15`) et sauvegarder le **Hall of Fame local** (`leconcierge_hof_v1` dans `localStorage`, top 5 parties avec scénario, titre, jours, score).

### 3. Intégration UI (`src/ui/TitleScreen.ts`, `src/ui/OverlaysView.ts`)
- Sur `TitleScreen` : sélecteur horizontal compact des 4 scénarios (titre, pastille difficulté, 2 puces d'effets) avant le bouton *Nouvelle partie*.
- Sur l'écran de fin (`#gameover` / écran victoire) : afficher le **Titre de Prestige**, le **Score**, un mini-récap 4 chiffres (Jours, Niveau, Quêtes résolues, Série max) et le meilleur score sur ce scénario.

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/PrestigeAndScenarios.test.ts` (schéma `scenarios.json`, `applyOverrides` immuable, 6 titres de prestige, score, Hall of Fame) et vérifier l’échec initial.
   ```bash
   npx vitest run tests/PrestigeAndScenarios.test.ts tests/SaveSystem.test.ts
   ```
2. **Vert (implémentation minimale)** : Créer `public/data/scenarios.json`, `src/core/ScenarioRules.ts`, `src/core/PrestigeRules.ts` puis intégrer `TitleScreen` et `OverlaysView`.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau fichier `tests/PrestigeAndScenarios.test.ts` :
  - validation de `public/data/scenarios.json` ;
  - `ScenarioRules.applyOverrides` modifie correctement les paramètres sans muter `CONFIG` global ;
  - attribution déterministe des 6 titres de prestige et calcul du score ;
  - sauvegarde/lecture du Hall of Fame et persistance `scenarioId` dans `SaveSystem`.
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
