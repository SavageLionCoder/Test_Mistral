# Règles de codage — Le Concierge

Règles communes à tout le code du projet (Three.js / Vite / TypeScript / Capacitor).
Objectif : un code **modulaire**, testable et maintenable.
Ce fichier vit dans `docs/` : une modification purement documentaire ne déclenche **pas** la CI
(`paths-ignore` sur `docs/**` et `*.md` dans `.github/workflows/web.yml`).

## 1. Taille des fichiers — max 700 lignes

- **Tout fichier source fait au plus 700 lignes** : `.ts`, `.css`, `.md`, et les JSON de `public/data/`.
- Dès ~600 lignes, anticiper le découpage ; à 700 lignes, c'est un **blocage** : découper avant de merger.
- On découpe en extrayant un module voisin avec une responsabilité claire (ex. `ui/LodgeView.ts`,
  `ui/SheetView.ts` extraits de `ui/UI.ts`), jamais en créant un "fichier fourre-tout".
- Cette limite est épinglée par un test : `tests/FileSize.test.ts` échoue si un fichier source dépasse 700 lignes.
- Ne comptent pas : binaires (`public/sprites/*.png`, `releases/**`) et sorties générées (`dist/`, `android/`).

## 2. Architecture modulaire

Arborescence et responsabilités (les flèches = sens des dépendances autorisé) :

```
src/
  core/      types.ts (interfaces des JSON), GameConfig (constantes CONFIG), GameRules (logique PURE),
             GameManager (état + bus d'événements on/emit), SaveSystem (localStorage), TimeSystem (jour/nuit)
  systems/   QuestSystem, IncidentSystem, InvestigationController, CouncilSystem
  world/     Building, Apartment, Resident        (entités 3D, Three.js)
  ui/        TitleScreen, Tutorial, UI            (DOM + CSS uniquement)
  utils/     CameraController, InputRaycaster, ArtLoader   (pont 3D <-> clics)
  main.ts    bootstrap : chargement, scène, boucle de rendu, wiring UI/systèmes
  audio.ts   sfx WebAudio synthétisés + haptique
  updater.ts live update self-hosted
public/data/*.json   TOUT le contenu du jeu (résidents, quêtes, cas, conseil, immeuble)
tests/       *.test.ts (Vitest) — logique pure uniquement
```

Règles de dépendances :

- `core/` ne dépend **ni de Three.js, ni du DOM** : logique pure, exécutable et testable en Node (Vitest).
  - Exception unique et assumée : les **helpers de persistance** (`SaveSystem`, `loadSettings`/`saveSettings`/`applySettings`
    dans `GameConfig.ts`) accèdent au `localStorage`/`document` **uniquement derrière des gardes explicites**
    (`typeof localStorage === 'undefined'`, `typeof document === 'undefined'`), pour que le module reste importable
    et testable en Node. Aucune règle métier ne touche au DOM.
- `systems/` et `ui/` dépendent de `core/` — **jamais l'inverse**.
- `world/` et `utils/` sont les seuls modules autorisés à toucher Three.js.
- `ui/` ne contient **aucune règle métier** : elle lit l'état via `GameManager`, appelle les systèmes,
  et se met à jour par événements (`manager.on('evt', ...)` / `manager.emit('evt')`).
- Pas de dépendances circulaires entre modules.

## 3. Données : JSON, jamais en dur dans le code

- Résidents, quêtes, cas d'enquête, propositions du conseil, immeuble → `public/data/*.json`, modifiables sans toucher au code.
- Chaque JSON a son interface dans `src/core/types.ts` (suffixe `Data`), chargé via `resolveJsonModule`.
- Constantes de gameplay (durée d'un jour, argent de départ, intervalles, seuils) → `CONFIG` dans `src/core/GameConfig.ts`.
- IDs stables en kebab-case (`colis-vole-1`) ; textes d'affichage en français dans le JSON, pas dans le code.

## 4. Conventions TypeScript

- `strict: true` (voir `tsconfig.json`) : **pas de `any`**, typer les paramètres et retours,
  utiliser `import type` pour les types (`isolatedModules: true`).
- Nommage : `PascalCase` pour classes et interfaces, `camelCase` pour variables/fonctions,
  `UPPER_SNAKE_CASE` pour les constantes (`CONFIG`), booléens préfixés `is/has/can`.
- Fichiers de classes en `PascalCase` (`GameManager.ts`), le reste en camelCase.
- Fonctions courtes, une responsabilité. Toute règle métier va dans une **fonction pure**
  (ex. `GameRules.applyDeltas(money, reputation, dm, dr)`) testable sans instancier le jeu.
- État global : singleton explicite (`GameManager.instance`) + bus d'événements `on`/`emit` plutôt que des imports croisés.
- Commentaires rares : JSDoc uniquement quand le « pourquoi » n'est pas évident. Pas de commentaires de narration.
- Pas de `console.log` de debug : le feedback passe par les toasts/textes flottants de l'UI.

## 5. UI, rendu 3D et accessibilité

- UI en **DOM/CSS** (`src/ui/*`, `src/style.css`) ; 3D en WebGL (Three.js). Ne pas mélanger :
  un clic 3D est capté par `utils/InputRaycaster.ts`, puis transmis à l'UI.
- Jamais de `alert()` : toasts et textes flottants (+/− sur les jauges) via l'UI.
- Respecter `prefers-reduced-motion` (réglage « réduction des mouvements ») et les tailles de texte S/M/L.

## 6. Tests et vérifications — TDD systématique

Avant chaque commit / PR, tout doit passer (Node 20 requis) :

```bash
npm test           # vitest run
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + vite build
```

**TDD systématique** (obligatoire, pas optionnel) :

- Toute évolution — feature, bugfix, refactor de logique métier — suit le cycle **red → green → refactor** :
  écrire le test d'abord (il échoue), puis le code minimal (le test passe), puis refactor.
- Toute règle métier ajoutée dans `core/` (ou un module pur) vient **avec un test** dans `tests/*.test.ts`,
  ajouté dans la même PR que le code qu'elle couvre.
- Tout **bugfix** vient avec un **test de non-régression** qui échoue avant le fix et passe après.
- Aucun merge sans `npm test` + `npm run typecheck` + `npm run build` verts localement (la CI ne se
  lance que sur `main`, après le merge : pas de CI sur les PR).
- Pas de dépendance ajoutée sans en discuter d'abord (`three` et `@capacitor/*` sont les seules deps runtime).
- Les **régressions réelles graves détectées par les tests** (échec de test / typecheck / build sur une branche
  auparavant verte, causé par du code — pas une panne d'infra CI) sont **loguées** dans
  [docs/REGRESSIONS.md](REGRESSIONS.md) : date, commit/PR, description, sévérité, run CI, commit de correction.

## 7. Git, CI et secrets

- Branches de travail : `vibe/<sujet>-bab000`. Commits courts, à l'impératif, préfixés
  (`feat:`, `fix:`, `docs:`, `chore:`), en français ou en anglais.
- PRs petites et focalisées. La CI (`web.yml`) ne tourne **que** sur push `main` (merge d'une PR) ou en
  manuel, **sauf** les changements purement doc (`docs/**`, `*.md`, `tools/**`, `public/sprites/**`) :
  aucune CI sur les PR, donc tests + typecheck + build exigés en local avant tout merge.
- **Aucun secret commité** : pas de clé, token ou keystore (voir `.gitignore`) ; la CI n'utilise aucun secret.
- Les livrables auto-commités par la CI (`releases/apk/*`, `releases/bundle.zip`, `releases/version.json`)
  ne sont jamais modifiés à la main.

## 8. Documentation

- Toute doc va dans `docs/*.md` (en français), est indexée dans la section **Docs** du README,
  et respecte elle-même la limite des **700 lignes** (découper + index si besoin).
- Mettre à jour le README (arborescence, commandes, section Docs) dès qu'on ajoute un dossier,
  une commande ou un fichier structurant.
