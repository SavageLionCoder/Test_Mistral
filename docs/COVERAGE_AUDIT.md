# Audit de couverture de code — Le Concierge

Audit initial sur `main` @ `08e9516` (175 tests) : **26,66 %** global, `core/` à 93 %, 6 systèmes à 0 %, `ui/`/`utils/`/`world/` à 0 %.
Objectif fixé : **80 % minimum par partie**, plus détection de code mort.

État actuel (`main` @ 2026-11-30, 603 tests, 43 fichiers de tests) :

| Partie | Stmts | Lines | Funcs | Branch | Seuil |
|---|---|---|---|---|---|
| `core/` | 99,7 % | 99,7 % | 100 % | 90,7 % | ≥ 80 % ✅ |
| `systems/` | 93,5 % | 93,5 % | 92,7 % | 82,9 % | ≥ 80 % ✅ |
| `ui/` | 97,0 % | 97,0 % | 89,4 % | 82,3 % | ≥ 80 % ✅ |
| `utils/` | 96,3 % | 96,3 % | 100 % | 100 % | ≥ 80 % ✅ |
| `world/` | 96,4 % | 96,4 % | 96,6 % | 88,3 % | ≥ 80 % ✅ |
| racine (`audio.ts`, `updater.ts`) | 99,1 % | 99,1 % | 100 % | 96,0 % | ≥ 80 % ✅ |
| **Global `src/` (hors `main.ts`)** | **96,8 %** | **96,8 %** | **94,3 %** | **85,6 %** | — |

> Note 2026-11-30 : après les fusions #43–#45, `ui/` était repassé à **79,5 % de branches** (< 80 %, gate rouge) ; corrigé par
> `tests/UiSheet.test.ts` (5 tests sur les branches de `SheetView.showSheet`) → 82,3 %. Voir `docs/REGRESSIONS.md`.

`src/main.ts` (bootstrap à effets de bord, démarre le jeu à l'import) est **hors périmètre** : exclu via `coverage.exclude` dans `vite.config.ts`.

## 1. Outillage (reproductible)

```bash
npm run test:coverage   # vitest run --coverage + node tools/check-coverage.mjs
```

- `package.json` : script `test:coverage` + devDeps `@vitest/coverage-v8@^2.1.9` et `jsdom@^26` (tests DOM/Three.js headless).
- `vite.config.ts` : bloc `test.coverage` (provider `v8`, `include: ['src/**/*.ts']`, `exclude: ['src/main.ts']`, reporters `text`/`json-summary`/`json`/`html` vers `coverage/`).
- `tools/check-coverage.mjs` : lit `coverage/coverage-summary.json`, agrège par partie (core/systems/ui/utils/world/racine) et **échoue (exit 1) si une partie < 80 %** sur statements, lignes, fonctions ET branches.
- `coverage/` est dans `.gitignore`. La CI continue de lancer `npm test` (sans couverture) : aucun changement de comportement CI.

## 2. Tests ajoutés (175 → 313)

| Fichier de test | Couvre |
|---|---|
| `tests/AllianceSystem.test.ts` | alliances dynamiques, affinité, bloc uni |
| `tests/EconomySystem.test.ts` | loyers retenus, charges, crédit (prendre/rembourser) |
| `tests/OccupancySystem.test.ts` | statuts present/work/vacation/vacant, arrivées/départs |
| `tests/CommonAreaSystem.test.ts` | decay des communs, ronde payante, seuil critique |
| `tests/ContractSystem.test.ts` | propositions J4, choix, progression, évaluation réussi/raté |
| `tests/SpecialistSystem.test.ts` | appel payant, intervention au jour dit, meilleur choix auto |
| `tests/QuestFlows.test.ts` | file de phase, cascades, postpone, coût PA (skills), startInvestigation |
| `tests/InvestigationLies.test.ts` | faux témoin quand réputation < 30 |
| `tests/CoreGaps.test.ts` | skills/clues/alliances GameManager, save/load, SaveSystem sans/corrompu, settings hors navigateur |
| `tests/Utils.test.ts` (jsdom) | CameraController, projectToScreen, InputRaycaster (hit/miss), ArtLoader (cache, fetch) |
| `tests/World.test.ts` (jsdom + renderer mocké + canvas 2d stub) | Resident, Apartment, Building, WorldScene headless |
| `tests/UiCore.test.ts` (jsdom) | UI.build/init, HUD, cartes/bulles, fiche quête, overlays, enquête |
| `tests/UiLodge.test.ts` (jsdom) | loge (agenda/téléphone/conseil/immeuble/indices), écran titre, tutoriel, domHelpers |
| `tests/UiBridge.test.ts` | callBridge avec/sans handler |
| `tests/Audio.test.ts` | sfx (contexte OK/suspendu/indisponible/coupé), haptic |
| `tests/Updater.test.ts` (étendu) | initLiveUpdate : offline, bundle à jour, nouveau bundle, LiveUpdate indisponible, ancien format |

Patterns utilisés : mocks `UiBridge`/`audio` par `vi.mock` (logique pure), `localStorage` stubbé, `// @vitest-environment jsdom` pour le DOM, mock partiel de `three` (`WebGLRenderer` factice) + proxy de contexte 2d canvas pour le monde 3D headless.

## 3. Code mort détecté et nettoyé

Détection par scan des exports/membres (scripts d'analyse ad hoc) + recoupement avec la couverture :

- **Imports inutilisés supprimés** : `CONFIG` dans `src/systems/ContractSystem.ts`, `PendingQuest` dans `src/ui/LodgeView.ts`.
- **Exports de valeurs jamais référencés hors de leur module → `export` retiré** :
  - `UPDATE_MANIFEST_URL` (`src/updater.ts` — référencée dans `docs/LIVE_UPDATE.md`, le symbole reste au même endroit),
  - `BUBBLE_EDGE` (`src/ui/ux.ts`),
  - `SPECIAL_QUEST_FACTORIES` + les 7 fabriques de quêtes spéciales (`src/core/specialQuests.ts`) : l'API publique du module devient `specialQuest(id, residentId)` seule (les fabriques restent internes, référencées par la map).
- Aucun membre privé mort, aucune fonction/const locale morte trouvés.
- Les lignes encore non couvertes (~1,6 % de `src/`) sont des branches défensives (catch localStorage, `??` de chargement, `prefers-reduced-motion`, repli `marker_dispute`), pas du code mort.

## 4. Limites

- Provider v8 : les fichiers jamais importés comptent leurs branches comme non prises.
- `main.ts` exclu du périmètre (bootstrap). `capacitor.config.ts` hors `include`.
- Tests lancés en Node 22 localement ; CI en Node 20 — même suite `vitest run`.
