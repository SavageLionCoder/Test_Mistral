# Journal des régressions — Le Concierge

Ce fichier logue chaque **régression réelle et grave détectée par les tests / vérifications**
(`npm test`, `npm run typecheck`, `npm run build`, ou la CI `web.yml` sur une branche auparavant verte).

## Ce qui compte (et ce qui ne compte pas)

- **Compte** : un échec de test, de `tsc --noEmit` ou de build causé par une modification de code
  (régression réelle), même si elle est corrigée avant le merge.
- **Ne compte pas** : les pannes d'infrastructure CI (ex. HTTP 429 de Maven Central, SDK indisponible,
  échec du push des livrables) — elles ne révèlent pas un défaut du code.

## Sévérité

| Niveau | Définition |
|---|---|
| 🔴 Bloquante | le jeu ne build plus, crash au démarrage, perte de données de sauvegarde, test critique en échec |
| 🟠 Majeure | mécanique de jeu cassée (règles fausses, fonctionnalité inutilisable), test en échec sur un système clé |
| 🟡 Mineure | régression détectée mais impact cosmétique ou cas limite — loguée pour traçabilité |

## Format d'une entrée

| Date | Commit / PR | Description | Sévérité | Détectée par | Correction |
|---|---|---|---|---|---|

## Journal

| Date | Commit / PR | Description | Sévérité | Détectée par | Correction |
|---|---|---|---|---|---|
| 2026-11-30 | merges PR #43/#44/#45 sur `main` | Après les fusions lifesim/planning/fix, la couverture `ui/` est tombée à **79,5 % de branches < 80 %** : la gate `npm run test:coverage` (seuil 80 %/partie, exit 1) est devenue rouge | 🟠 Majeure (gate CI) | `npm run test:coverage` en local ( « ECHEC: ui — branches à 79.5 % » ) | 5 nouveaux tests dans `tests/UiSheet.test.ts` (branches de `SheetView.showSheet` : lifesim, postpone, selfdone, mystère, sans résident) → ui 82,3 %, gate verte (exit 0) |
| 2026-11-28 | PR #2, branche `vibe/live-update-2899d1` | `src/updater.ts(16,45)` : `error TS2353` — `updateUrl` n'existe pas dans le type `SyncOptions` (appel à l'API live-update mal typé) ; le build web échouait | 🟠 Majeure | `npm run build` (tsc) en CI, run `46187839912` (étape « Build web ») | corrigé sur la branche avant merge — run suivant `46189612089` vert |
| 2026-11-29 | PR #12 (`568c7a7`) — détectée en mergant la PR #14 | **Enchaînement des arcs cassé** : `QuestSystem.resolveChoice` ne pousse plus `p.data.next` dans `followups` → la partie suivante d'un arc (5 parties, PR #10) n'apparaît jamais. Régression réelle de code, pas d'infra | 🟠 Majeure | `tests/QuestSystem.test.ts` (PR #14) : « resolveChoice … enchaîne la partie suivante » en échec après merge #12+#14 | restauré dans `resolveChoice` (fix commit suivant) — 103/103 tests verts |

## Processus

1. Dès qu'un test / typecheck / build échoue à cause du code sur une branche, ouvrir une entrée ici
   (date, commit/PR, description, sévérité, run CI concerné).
2. Corriger, puis compléter la colonne **Correction** (commit de fix + run CI vert).
3. Une entrée ne se supprime jamais : c'est un historique. On peut la marquer « corrigée » dans la colonne Correction.
