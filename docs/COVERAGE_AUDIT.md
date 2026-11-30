# Audit de couverture de code — Le Concierge

Audit réalisé sur `main` @ `1fa0153` (17 fichiers de tests, **174 tests, tous au vert**, ~3,4 s).
Outil : Vitest 2.1.9 + provider **v8** (`@vitest/coverage-v8@2.1.9`, installé en `--no-save` pour cet audit, non committé — voir §5).

## 1. Comment reproduire

```bash
npm install --no-audit --no-fund
npm install --no-save --no-audit --no-fund @vitest/coverage-v8@^2.1.9
npx vitest run --coverage \
  --coverage.reporter=text \
  --coverage.reporter=json-summary \
  --coverage.reporter=json \
  --coverage.reportsDirectory=coverage
```

Rapport brut : `coverage/coverage-final.json` + `coverage/coverage-summary.json` (dossier à ne pas commiter, ajouté au `.gitignore`).

## 2. Résultats globaux

| Métrique | Total | Couvert | % |
|---|---|---|---|
| Statements | 4126 | 1165 | **28,23 %** |
| Lignes | 4126 | 1165 | **28,23 %** |
| Branches | 534 | 449 | 84,08 % |
| Fonctions | 165 | 123 | 74,54 % |

Hors `capacitor.config.ts`, `src/` seul : **28,3 %** de statements (1165/4120).

Répartition par dossier (`src/`) :

| Dossier | Statements | Branches | Fonctions | Lecture |
|---|---|---|---|---|
| `core/` | **93,53 %** | 90,31 % | 91,76 % | logique pure bien testée |
| `systems/` | **41,89 %** | 72,0 % | 65,0 % | 3 systèmes à 100 %, 6 à 0 %, QuestSystem à 63 % |
| `ui/` | **13,35 %** | 96,29 % | 57,14 % | seul `ux.ts` est couvert |
| `utils/` | **0 %** | 0 % | 0 % | pont Three.js, mocké dans les tests |
| `world/` | **0 %** | 0 % | 0 % | entités 3D Three.js, mockées (`import type`) |
| racine (`main.ts`, `audio.ts`, `updater.ts`) | 0 / 0 / 50 % | — | — | bootstrap, WebAudio, live-update réseau |

## 3. Détail par fichier (`src/`)

| Fichier | Stmts % | Branches % | Fonctions % | Zones non couvertes |
|---|---|---|---|---|
| `core/GameConfig.ts` | 100 | 100 | 100 | — |
| `core/TimeSystem.ts` | 100 | 100 | 100 | — |
| `core/types.ts` | 100 (0 stmt) | — | — | types uniquement |
| `systems/CouncilSystem.ts` | 100 | 90,5 | 100 | lignes 14, 73, 115 |
| `systems/IncidentSystem.ts` | 100 | 85,7 | 100 | ligne 12 |
| `ui/ux.ts` | 100 | 100 | 100 | — |
| `core/GameRules.ts` | 98,5 | 94,3 | 100 | 173, 175, 177 (`default: return 0` de `weeklyObjectiveProgress`) |
| `core/specialQuests.ts` | 89,0 | 90,0 | 88,9 | 122-138 (définition de la quête `etat_des_lieux`) |
| `core/GameManager.ts` | 88,4 | 78,6 | 72,7 | 120-162 : `addClue`, `addXp`, `skillLevel`, `useFreeSkillToday`, `adjustAlliance`, `setPaused`, `setSpeed` |
| `core/SaveSystem.ts` | 87,8 | 75,0 | 100 | 12, 29, 36-37, 47 (blocs `catch` localStorage indisponible + branche `submitScore`) |
| `systems/InvestigationController.ts` | 92,3 | 83,3 | 100 | 26-30 : branche « faux témoin » (decoy) quand `GameRules.liesWhen(reputation)` |
| `systems/QuestSystem.ts` | 63,1 | 60,3 | 57,9 | `update()` (file de phase + timer), `onNewDay()` (cascades), `spawnSpecial` différé, `open`/`dismissSheet`/`openFromApartment` (UI), `apCostFor` (skills bricolage), `resolveChoice`, `postpone`, `escalate` (+ cascade « fuite en dessous »), `startInvestigation`, `finish` |
| `ui/Tutorial.ts` | 44,7 | 0 | 0 | la plupart des méthodes d'étapes (23-95) ; seules les données sont couvertes |
| `updater.ts` | 50,0 | 100 | 66,7 | 59-85 : `initLiveUpdate()` (fetch du manifeste + `LiveUpdate.downloadBundle/setNextBundle`) |
| `systems/AllianceSystem.ts` | 0 | 0 | 0 | tout (38 lignes) |
| `systems/CommonAreaSystem.ts` | 0 | 0 | 0 | tout (63 lignes) |
| `systems/ContractSystem.ts` | 0 | 0 | 0 | tout (113 lignes) |
| `systems/EconomySystem.ts` | 0 | 0 | 0 | tout (65 lignes) |
| `systems/OccupancySystem.ts` | 0 | 0 | 0 | tout (114 lignes) |
| `systems/SpecialistSystem.ts` | 0 | 0 | 0 | tout (69 lignes) |
| `ui/TitleScreen.ts` | 0 | 0 | 0 | tout (36 lignes) |
| `ui/UI.ts` | 0 | 0 | 0 | tout (870 statements — dette connue : fichier > 700 lignes à découper, voir `CODING_RULES.md` §1) |
| `utils/ArtLoader.ts` | 0 | 0 | 0 | tout (25 lignes) |
| `utils/CameraController.ts` | 0 | 0 | 0 | tout (64 lignes) |
| `utils/InputRaycaster.ts` | 0 | 0 | 0 | tout (21 lignes) |
| `world/Apartment.ts` | 0 | 0 | 0 | tout (247 lignes) |
| `world/Building.ts` | 0 | 0 | 0 | tout (549 lignes) |
| `world/Resident.ts` | 0 | 0 | 0 | tout (217 lignes) |
| `audio.ts` | 0 | 0 | 0 | tout (71 lignes, WebAudio) |
| `main.ts` | 0 | 0 | 0 | tout (577 lignes, bootstrap) |

## 4. Diagnostic

1. **La logique pure est bien couverte** : `core/` à 93,5 % — conforme à l'architecture visée (`core/` sans Three.js ni DOM, testé en Node). Les 174 tests couvrent `GameRules`, `GameConfig`, `TimeSystem`, `SaveSystem`, `GameManager` (partiellement), `CouncilSystem`, `IncidentSystem`, `InvestigationController` (partiellement), `QuestSystem` (partiellement), `ux.ts`.
2. **6 systèmes métier entiers à 0 %** (~450 statements) : `OccupancySystem`, `EconomySystem`, `ContractSystem`, `CommonAreaSystem`, `AllianceSystem`, `SpecialistSystem`. Ce sont des candidats prioritaires : ils vivent dans `systems/` et ne semblent pas dépendre de Three.js — testables tels quels en Vitest.
3. **`QuestSystem` à 63 %** : les chemins UI (ouverture de fiche, toast) et plusieurs règles (postpone, escalade/cascade, coût PA avec skills) ne sont pas exercés.
4. **Tout ce qui touche Three.js ou le DOM est à 0 %** : `world/` (1013 lignes), `utils/` (110), `ui/UI.ts` (1256 lignes), `TitleScreen`, `main.ts`, `audio.ts`. Dans les tests existants, ces modules ne sont référencés que par `import type` + mocks — ils ne sont jamais exécutés. Il n'y a pas d'environnement `jsdom`/`happy-dom` configuré.
5. **Aucun seuil de couverture n'est défini** et la CI ne lance que `npm test` (pas de `--coverage`) : la couverture n'est ni mesurée ni protégée en CI.

## 5. Recommandations (par ordre de priorité)

1. **Couvrir les 6 systèmes à 0 %** (`OccupancySystem`, `EconomySystem`, `ContractSystem`, `CommonAreaSystem`, `AllianceSystem`, `SpecialistSystem`) : tests unitaires purs, peu coûteux, gain ~450 statements. À faire avant toute chose.
2. **Compléter `QuestSystem`** (postpone, escalade + cascade, `apCostFor` avec skills, `onNewDay`) et `GameManager` (skills, alliances, clues, `useFreeSkillToday`) : ce sont des règles métier réelles, actuellement non protégées.
3. **Rendre la couverture reproductible et mesurée** : ajouter `@vitest/coverage-v8` en devDependency + script `npm run test:coverage` + bloc `coverage` dans `vite.config.ts` (provider `v8`, reporters `text` + `json-summary` + `html`, `include: ['src/**/*.ts']`, `exclude` de `capacitor.config.ts`). **À discuter avant ajout** (règle « pas de dépendance sans discussion », `CODING_RULES.md` §6).
4. **Définir un périmètre de couverture réaliste** : soit scope « logique testable » (`src/core/**`, `src/systems/**`, `src/ui/ux.ts`) avec seuils (`coverage.thresholds`), soit garder `src/` entier et exclure `world/`, `utils/`, `main.ts`, `audio.ts` du rapport. Les modules Three.js/DOM restent hors scope tant qu'il n'y a pas de mocks 3D ou d'env DOM.
5. **UI DOM** : si on veut couvrir `ui/`, ajouter `jsdom` (ou `happy-dom`) comme environnement de test dédié — mais découper d'abord `ui/UI.ts` (> 700 lignes, dette connue) selon `CODING_RULES.md` §1.
6. **CI** : étape optionnelle `npx vitest run --coverage --coverage.reporter=json-summary` + artifact du rapport HTML, non bloquante au début, puis seuils une fois le socle atteint.

## 6. Limites de cet audit

- Provider v8 : la couverture de branches compte chaque branche ; les fichiers jamais importés comptent 1 branche « non prise » (d'où des % de branches à 0 sur les fichiers à 0 %).
- `capacitor.config.ts` est inclus par défaut dans le rapport (hors `src/`) — à exclure via `coverage.exclude`.
- Audit lancé en local (Node 22) ; la CI tourne en Node 20 — les chiffres sont ceux de `vitest run --coverage` sur la branche auditée.
