# Test_Mistral — Le Concierge (Three.js / Vite / TypeScript)

**Le Concierge** est un jeu de gestion/simulation 3D jouable dans le navigateur (et en APK Android) :
vous êtes le concierge de l'immeuble « Les Lilas », un petit bâtiment résidentiel affiché en maquette 3D
en coupe (cutaway) de 2 colonnes × 4 niveaux (RDC + 3 étages, 8 appartements dont 2 atypiques).
Vous gérez les doléances des **8 voisins** en temps réel, entre trois jauges : **argent** et
**réputation** qui décident de votre survie, et **🧹 l'entretien de l'immeuble** qui se dégrade
petit à petit : des **tâches d'entretien arrivent dans la file comme des quêtes** (reportables au lendemain,
max **2 traitées par jour** — sinon l'immeuble se dégrade), ou via une **société de nettoyage** appelée au Standard (chère).

Stack : **Three.js (WebGL) + Vite + TypeScript** ; APK Android via **Capacitor**. Zéro licence, zéro secret CI.

## Comment ça se joue

- Le temps passe en continu : un **jour dure 180 s** avec un **cycle jour/nuit complet** — aube → jour
  ensoleillé → crépuscule → nuit étoilée — les 3 panoramas (`background_day/dusk/night`) sont fondus en
  continu et les lumières 3D suivent ; la frise de la journée (barre du HUD et agenda) est graduée
  **6h / midi / 18h**, calée sur ce cycle (aube à 6h, crépuscule à 18h) ; au changement de jour, **30 % de chance de pluie**. Les
  **nouvelles quêtes sont réparties sur toute la journée** (délai aléatoire 50–150 % du créneau 180 s / 5 ≈ 36 s,
  **doublé la nuit** ; 5 maximum en file d'attente), signalées par un marqueur
  au-dessus de l'appartement et une carte en bas de l'écran. Certaines quêtes ne sortent **que le jour ou que la nuit**
  (champ `when` dans `public/data/quests/`), un voisin au travail ne génère que des urgences, et un voisin **en vacances**
  ne génère que des quêtes de vacances (plantes, courrier, cambriolage).
- Cliquez sur un **appartement** (ou sur sa carte) pour ouvrir la quête : portrait et **confiance** du
  voisin (étoiles), texte de la doléance et **3 choix dont l'impact est affiché avant de cliquer**
  (ex. « Payer un plombier » = −10 argent, +5 réputation).
- Si vous ignorez une quête trop longtemps, elle **s'échelonne** : −5 réputation et le voisin passe en
  humeur **mécontent**.
- Le contenu est riche : chaque voisin a un **lore** et un **ton** (normal / comique / absurde, affiché
  dans la fiche), **15 à 20 mini-quêtes par résident** (155 au total) : 10 impliquent le voisin de **palier**
  ou du **dessus** (`involves`), et le reste forme des **arcs suivis de 5 parties** (`chain`/`part`/`next`,
  label « Partie X/5 » ; 2 arcs par résident, 1 pour Lucas) dont la partie suivante se déclenche
  automatiquement à la résolution.
- Certaines quêtes sont des **mystères** (badge « ? » violet ; 2 cas : colis volé, télescope saboté) :
  « Enquêter » (ou la loupe 🔍, badgée du nombre de mystères en attente) ouvre le **mode enquête guidé**
  — briefing de l'affaire, la caméra zoome sur la pièce, vous cliquez sur **3 indices** (compteur affiché),
  puis vous désignez **1 coupable parmi 3 suspects**. Bonne accusation = récompense (ex. +10 argent,
  +8 réputation) ; mauvaise = −5 argent et −5 réputation.
- **Game over** si l'argent ou la réputation tombe à 0 : écran de score (jours tenus, quêtes résolues),
  **médaille** selon la durée (🥉 ≥ 3 j, 🥈 ≥ 5 j, 🥇 ≥ 10 j) et **record** 🏆 persisté, bouton pour
  recommencer.
- **Sauvegarde automatique** dans le `localStorage` après chaque action : recharger la page reprend la
  partie (jauges, jour, quêtes résolues) ; le record, les réglages et le tutoriel vu sont aussi persistés.
- Une fine **barre de progression de la journée** sous le HUD indique l'avancement dans la journée,
  colorée selon la phase (aube, jour, crépuscule, nuit).
- **Panneau 🧹 Concierge** (bouton unique en bas de l'écran, qui remplace les anciens boutons HUD) : un seul panneau à onglets — **Agenda** (contrat de la semaine + rondes de la loge + rendez-vous + planning des interventions sur les 4 prochains jours), **Standard** (appels en attente, appeler un spécialiste payant selon un palier qui fixe le délai — urgence aujourd’hui, standard J+1/J+2, éco J+3/J+4 — avec liaison possible à une quête en attente, crédit bancaire), **Conseil**, **Immeuble** (état de chaque appartement, parties communes + rondes, compétences) et **Indices** (mystère du hall).
- 🏛️ **Conseil syndical** (onglet **Conseil** du panneau 🧹 Concierge, badge « ! » quand une réunion est en
  attente) : le conseil se réunit **tous les 4 jours** (J4, J8, J12…) et la loge s'ouvre
  automatiquement en réunion. Proposez une **amélioration de l'immeuble** (🔧) ou une **règle de copro** (📜)
  parmi 3 propositions tirées au sort (`council.json`) : le conseil vote selon votre réputation et la
  confiance des voisins. Adoptée = coût, réputation, confiance et effets durables (revenu/jour, règles
  « apaisantes » qui ralentissent l'escalade des doléances) ; rejetée = −2 réputation. Règles et
  améliorations votées listées dans la loge et persistées dans la sauvegarde.
- 🛠️ **Interface admin** (bouton **🛠️ Admin** du menu titre et du menu pause) : panneau à onglets
  **Jauges** (argent, réputation, entretien de l’immeuble, entretien traité aujourd’hui X/2,
  moral moyen, amitié moyenne, PA, jour + phase + 🕐 heure 24h, palier, niveau de l’immeuble, propreté X/max, label de l’immeuble (taudis→prestige), sécurité, bruit moyen, emploi du temps X/10h, escalade, crédit, record…),
  **Quêtes** (file d’attente détaillée en tête — ordre, criticité, report, urgence — puis le
  catalogue complet avec métadonnées et état : en file, sortie aujourd’hui, arc lancé, mystère…,
  et les **quêtes du pool** des résidents arrivants), **Conseil** (intervalle J+4, réunion en
  attente/prochaine, réunions tenues, revenu/jour, facteur d’escalade, chance de vote, **toutes les
  propositions** avec état adopté ou non et **sponsor**, plus les **exclusions** des voisins
  détestés (amitié à 0) soumises au vote) et
  **Autres** (grille des 8 appartements, résidents avec confiance/**moral**/**amitié** + baseline
  sociale + statut, pool de résidents candidats, parties communes, entretien du jour, spécialistes
  prévus, contrat actif avec progression, compétences, cas d’enquête, indices, alliances, crédit,
  tâches d'entretien), et **👤 Personnages** (fiche par personnage connu — résident installé ou candidat du pool : portrait, lore, métier, ton, moral/amitié, affinités, quêtes liées, sponsor au conseil, habite ou non l'immeuble), et **📅 Planning** (grille J..J+4 × créneaux, heures planifiées, entrées en retard ⏰). Les propositions du conseil portent un tag **🔨 élément niv.X** pour les travaux visuels, et chaque fiche 👤 Personnages affiche la ligne de vie (😴 repos · 💼 carrière · ⚠️ · 🐀 · 🥷). Au titre, l'admin affiche l'état de la sauvegarde ; en jeu, l'état live.
- **Mécaniques de profondeur** : **points d'action** (⚡ 12/jour (rondes, contrats, enquêtes) ; chaque quête coût 1-3 PA selon son **urgence** 🔥 ;
  à 0 PA, « Reporter à demain » n'est possible que si le voisin a confiance ≥ 1 ★, sinon la quête échoue avec malus et peut **se propager en
  cascade** le lendemain, ex. fuite vers l'appartement du dessous) ; **économie** (charges 4/jour, loyer 3/jour/appartement
  loué — retenu si confiance ≤ −1 → quête « loyer impayé » ; crédit de 30 remboursé 3/jour) ; **alliances dynamiques** entre voisins
  (profils âge/richesse/palier + historique des disputes) qui forment des **blocs** et pèsent sur les votes du conseil ;
  **occupancy** des appartements (présent / au travail selon l'horaire fixe du voisin / en vacances 3-5 j avec leurs quêtes /
  à louer 3-10 j puis arrivée d'un nouveau voisin depuis `residents_pool.json`) ; **contrats du syndic** (3 objectifs proposés
  tous les 4 jours, 1 choisi, récompense ou malus à la réunion suivante) ; **mystère global du hall** (chaque enquête résolue rapporte
  un **indice persistant** dans l'onglet 🔍 ; accusation possible à tout moment mais risquée sans assez d'indices ; faux
  témoignages si réputation < 30) ; **compétences** du concierge (3 pistes × 3 niveaux, XP par type de quête, `skills.json`, passifs
  uniquement) ; **parties communes** (hall, paliers, cave, toit) dont la condition décroît chaque jour et qu'on remonte par des
  **rondes** (−2 PA, −3 💰, +40) avant l'incident, ou par des **tâches d'entretien** (`maintenance.json` : balayage, vitres, porte, plantes, paliers, ampoule,
  poubelles de cave, toit, grand ménage) qui **arrivent chaque jour dans la file comme des quêtes** : on peut les **reporter au lendemain**,
  mais on ne peut en **traiter que 2 par jour** soi-même (compteur X/2 dans l'onglet 🏠 Immeuble) — une tâche ignorée ou expirée
  fait **dégrader** la zone concernée (-15 🧹) et rapporte de l'XP **bricolage** si on la fait soi-même ; la jauge 🧹 du HUD affiche l'état général.
- **Niveaux de l'immeuble** (1..5) : la **propreté max** passe de 20 à 100 ; les **étages se débloquent** (réputation ≥ 40 = 1er étage, ≥ 60 = 2e, ≥ 80 = 3e) et leurs appartements restent **en noir** tant que le niveau est verrouillé ; le passage de niveau exige réputation + **améliorations votées au conseil syndical** (voir [docs/NIVEAUX_IMMEUBLE.md](docs/NIVEAUX_IMMEUBLE.md)).
- **📅 Planning (agenda façon Outlook)** : la vue Agenda de la loge est une grille **J..J+4 × créneaux** (🌅 Matin 7h–11h = 4h / 🌇 Après-midi 13h–17h = 4h / 🌙 Soir 19h–21h = 2h, soit **10h/jour**) ; le bonus de vitesse du meilleur choix décroit avec le retard : **+3 (jour même) / +2 (J+1) / +1 (J+2) / 0** ; chaque quête a une durée 0–4h (champ `hours` ou dérivée), on la traite « maintenant » (réservation dans le premier créneau dispo, débordant sur les suivants) ou on la **planifie** dans un créneau choisi ; une entrée en retard perd du bonus de réputation ; « faire soi-même » rapporte plus que le spécialiste (voir [docs/PLANNING.md](docs/PLANNING.md)).
- **Évolution** : chaque voisin a une confiance (−2 … +3) qui pilote son humeur 3D (heureux / mécontent) ;
  l'immeuble évolue visuellement par **paliers** — Crise → Niv. 1 → Rénové → Prestige — selon réputation,
  jours tenus et quêtes résolues.
- **Écrans** : chargement → **titre** (Continuer / Nouvelle partie / Réglages, record affiché ; le jeu
  tourne en pause derrière, immeuble illuminé) → **tutoriel** en 3 étapes à la première partie → jeu.
  HUD : **pause**, **vitesse ×1/×5**, **horloge 24h** (heure de l'immeuble calée sur le cycle jour/nuit) + badge **Niv. X · nom du niveau**, **loupe**, pilule ⚡ **PA**, et bouton 🧹 **panneau Concierge** en bas de l'écran.
  Menu pause : Reprendre / Réglages / Quitter vers le titre. **Réglages** : effets sonores, vibrations,
  taille de texte (S/M/L), réduction des mouvements (respecte `prefers-reduced-motion`), et ligne
  « Télécharger l'APK » si un build plus récent est publié.
- **Feedback** : sfx WebAudio synthétisés (`src/audio.ts`), vibrations, textes flottants (+/− sur les
  jauges avec flèche de tendance ▲/▼), toasts et flash d'erreur.

Données du jeu (modifiables sans toucher au code) : `public/data/` — `residents.json` (**8 voisins** avec leur
**lore** et leur **ton** normal/comique/absurde, affiché dans la fiche de quête), `quests/` (**162 quêtes**, découpées en `part-*.json` via `index.json` :
mini-quêtes liées au voisin de palier/du dessus via `involves`, et arcs suivis en 5 parties via
`chain`/`part`/`next`), `cases.json` (**2 cas d'enquête** : briefing, 3 indices, 3 suspects, coupable,
récompenses), `council.json` (**8 propositions du conseil syndical** : 4 améliorations 🔧 + 4 règles de
copro 📜), `contracts.json` (**contrats du syndic** : 3 objectifs proposés tous les 4 jours),
`skills.json` (compétences 3×3), `maintenance.json` (**10 tâches d'entretien** proposées comme des quêtes : zone cible, coûts PA/argent, restauration, XP bricolage), `residents_pool.json` (nouveaux voisins possibles), `building.json` (immeuble **2×4 = 8 appartements**, RDC + 3 étages dont 2 atypiques :
observatoire de Prof. Céleste et atelier de Léon l'inventeur).

## Lancer le jeu en local

Prérequis : **Node.js 20** (et npm).

```bash
npm install
npm run dev        # serveur Vite avec hot reload -> http://localhost:5173
```

Autres commandes utiles :

```bash
npm test           # tests Vitest — 42 fichiers / 593 tests (règles, systèmes, UI/UX, admin, social, responsive, sauvegarde, données JSON, world, utils)
npm run test:coverage  # vitest + coverage v8 : seuil 80 % par partie de src/ (exit 1 si non atteint, voir docs/COVERAGE_AUDIT.md)
npm run typecheck  # tsc --noEmit
npm run build      # typecheck + build Vite -> dist/ (site statique)
npm run preview    # sert le dist/ localement
```

## APK Android

Build local (nécessite Android Studio / SDK Android) :

```bash
npm run build
npx cap add android     # une seule fois (crée le projet android/)
npm run cap:sync        # copie dist/ dans android/
# ouvrir android/ dans Android Studio -> Build APK (debug key auto)
```

**APK prêt à l'emploi** : la CI build automatiquement un APK debug à **chaque build** et le commit dans
le repo : `releases/apk/concierge-<build>.apk`, **versionné par le numéro de build CI**
(`versionCode`/`versionName` = `github.run_number`). Seuls les **5 derniers** APK sont conservés dans
`releases/apk/` ; le build courant est référencé dans [`releases/version.json`](releases/version.json)
(champ `apkUrl`). L'APK du run est aussi disponible en artifact CI (nom `concierge-apk`). Le keystore de
release reste local et n'est jamais committé (voir `.gitignore`).

En CI, les livrables auto-commités dans **`releases/`** sont : `apk/concierge-<build>.apk` (rétention :
5 derniers builds) + `bundle.zip` (dist/ zippé) + `version.json` (manifeste : `build`, `apkUrl`,
`bundleUrl`). Aucun secret requis.

## Mise à jour auto de l'app (live update)

L'app vérifie `releases/version.json` au démarrage : le bundle live-update est versionné par le
**numéro de build** (`build`) et appliqué au prochain lancement (plugin
`@capawesome/capacitor-live-update`, rollback auto) ; si un nouvel APK est publié (`apkUrl` →
`releases/apk/concierge-<build>.apk`), un toast apparaît au démarrage et une ligne
« Télécharger l'APK » dans les réglages.
Déploiement = un push sur `main`. Détails & hébergement (repo privé) : [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md).

## La CI

Workflow : [`.github/workflows/web.yml`](.github/workflows/web.yml) — détail complet dans
[docs/CI_SETUP.md](docs/CI_SETUP.md).

- **Déclencheurs** : push sur `main` (au merge d'une PR), ou manuel (`workflow_dispatch`) — **pas de CI
  sur les PR** — en ignorant les changements purement doc (`docs/**`, `*.md`, `tools/**`, `public/sprites/**`).
- **Étapes** : Node 20 → Java 17 → SDK Android → `npm install` → `npm test` (Vitest) →
  `npm run build` → artifact `dist-web` → `npx cap add/sync android` → `./gradlew assembleDebug` →
  artifact `concierge-apk` → APK versionné `releases/apk/concierge-<build>.apk` (rétention : 5 derniers
  builds, version = n° de build) et **commit + push automatique sur `main`** (avec `fetch` +
  `rebase` pour éviter les rejets, message
  `chore: livrables auto (APK build <n> + live-update) <sha> [skip ci]`).
- **Aucun secret requis** (plus de licence Unity depuis le passage à Three.js) ; le workflow a
  `permissions: contents: write` uniquement pour pouvoir commiter l'APK.

## Arborescence

```
index.html  vite.config.ts  tsconfig.json  package.json  capacitor.config.ts
public/sprites/*.png    38 textures (3 panoramas jour/crépuscule/nuit, façade, logo, hall + paliers,
                        8 intérieurs d'appartements, 8 résidents, 8 portraits, 7 marqueurs)
public/data/*.json      contenu du jeu (8 résidents avec lore, 2 cas, 8 propositions conseil, immeuble 2×4) ;
                        public/data/quests/  162 quêtes en 10 parties part-*.json (index.json)
src/main.ts             bootstrap : chargement, scène 3D, boucle de rendu, écrans (titre, tutoriel),
                        wiring UI/systèmes + live update au démarrage
src/audio.ts            sfx WebAudio synthétisés + haptique (navigator.vibrate)
src/core/               GameConfig (constantes + réglages), GameRules (pur, testé), GameManager (état),
                        SaveSystem (localStorage + record), TimeSystem (cycle jour/nuit complet), types,
                        AdminStats (vue admin pure : jauges, quêtes, conseil, autres — testée)
src/systems/            QuestSystem (spawn/résolution + humeurs + arcs), IncidentSystem (escalade),
                        InvestigationController (enquête guidée), CouncilSystem (conseil syndical, réunion J4+)
src/world/              Building (maquette + paliers d'évolution), Apartment, Resident (humeurs 3D)
src/ui/                 TitleScreen, Tutorial, ux.ts (helpers purs testés), UiBridge (pont systems->UI), templates.ts,
                        UI (coquille : HUD, file de quêtes, bulles) + vues SheetView/LodgeView/InvestigationView/OverlaysView/AdminView,
                        viewModels.ts, domHelpers.ts — DOM/CSS uniquement
src/*.css               style.css (base+HUD+bulles), panels.css, screens.css, lodge.css, concierge.css, admin.css (< 700 lignes chacune)
src/updater.ts          live update self-hosted v6 (fetch version.json, downloadBundle, setNextBundle)
src/utils/              CameraController (ortho + zoom), ArtLoader, InputRaycaster (clic 3D)
tests/                  tests Vitest (règles, systèmes, sauvegarde, live-update, données JSON, sprites, tailles de fichiers)
tests/helpers/          quests.ts (reassemble public/data/quests/part-*.json pour les tests)
tools/gen_sprites.py    sprites pixel art d'origine, sous-ensemble (Python stdlib)
tools/android-edge-to-edge.mjs  patch edge-to-edge du thème Android généré par `cap add` (CI, après `cap sync`) : jeu en pleine hauteur, marges barre système/caméra en safe-area CSS
docs/                   LE_CONCIERGE.md (vision/décisions), UI_UX.md (inventaire), CODING_RULES.md (règles + TDD), REGRESSIONS.md (journal),
                        QUESTS.md (schéma des quêtes, lecture IA), CI_SETUP.md, LIVE_UPDATE.md, SPRITES.md
.github/workflows/      web.yml (CI web + APK auto versionné par n° de build)
releases/               apk/concierge-<build>.apk (5 derniers, buildés par la CI), bundle.zip, version.json
```

## Docs

- [docs/LE_CONCIERGE.md](docs/LE_CONCIERGE.md) — vision, décisions de conception, écrans & UX, mapping Unity → Three.js, roadmap
- [docs/CODING_RULES.md](docs/CODING_RULES.md) — règles de codage : max 700 lignes par fichier, architecture modulaire (`core` pur → `systems`/`ui`), données en JSON, conventions TS, tests, CI
- [docs/REGRESSIONS.md](docs/REGRESSIONS.md) — journal des régressions graves détectées par les tests (format, sévérité, entrées)
- [docs/UI_UX.md](docs/UI_UX.md) — inventaire des fonctionnalités UI/UX et leur couverture de tests (PR #15)
- [docs/QUESTS.md](docs/QUESTS.md) — contrat (schéma) des quêtes `public/data/quests/`, imposé par `tests/QuestSchema.test.ts` (PR #25)
- [docs/COVERAGE_AUDIT.md](docs/COVERAGE_AUDIT.md) — audit de la couverture de code (Vitest v8) : 28,2 % global, `core/` à 93,5 %, zones à 0 % et recommandations
- [docs/CI_SETUP.md](docs/CI_SETUP.md) — détail du workflow CI (étapes, artifacts, APK auto versionné)
- [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md) — mise à jour auto de l'app (bundle web + APK) depuis `releases/`
- [docs/SPRITES.md](docs/SPRITES.md) — les 38 textures et comment les remplacer / étendre l'immeuble
- [docs/QUESTS.md](docs/QUESTS.md) — schéma des quêtes `public/data/quests/` (champ par champ, enums, arcs, mystères, liens croisés, checklists) + test de contrat `tests/QuestSchema.test.ts`
- [docs/NIVEAUX_IMMEUBLE.md](docs/NIVEAUX_IMMEUBLE.md) — niveaux de l’immeuble (1..5) : propreté max 20→100, déblocage des étages (40=1er, 60=2e, 80=3e), appartements inoccupés en noir, passage de niveau = réputation + améliorations du conseil syndical
- [docs/PLANNING.md](docs/PLANNING.md) — emploi du temps façon agenda (créneaux Matin 4h / Après-midi 4h / Soir 2h, planifier vs maintenant, décroissance du bonus de réputation, artisan soi-même vs spécialiste) + onglet admin Planning
