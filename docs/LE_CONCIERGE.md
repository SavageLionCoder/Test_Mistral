# Le Concierge — doc de synthèse (v2 — moteur Three.js)

Jeu de gestion/simulation 3D pour navigateur mobile/desktop, développé avec un workflow IA.
**Changement de stack acté : Unity 6.6 supprimé → Three.js (WebGL) + Vite + TypeScript.**
Les PNG de `public/sprites/` (38 textures aujourd'hui : pixel art d'origine + illustrations récentes) sont réutilisés comme textures.

## 0. Pourquoi Three.js (impacts majeurs)

| Aspect | Avant (Unity 6.6) | Maintenant (Three.js) |
|---|---|---|
| Licence | Licence Unity requise, secrets CI | **Aucune licence**, CI 100 % gratuite |
| Build local | Éditeur lourd (plusieurs Go) | `npm install` + `npm run dev` (Vite, hot reload instantané) |
| Build CI | Unity headless ~10–25 min, secrets | `npm ci && npm test && npm run build` en ~1–2 min, zéro secret |
| APK Android | Build Unity natif | **Capacitor** (WebView + `npx cap add android`), debug key auto, keystore release jamais commité |
| Distribution | APK uniquement | `dist/` statique (web) **ou** APK Capacitor ; repo privé = pas de Pages public, partage privé ou APK |
| Code généré par IA | C# (bien) | **TypeScript** (mieux : typé, erreurs à la compile) |
| Taille | APK ~40–70 Mo | `dist/` ~300–600 Ko (three tree-shaken) |

## 1. Vision (inchangée)

Tu es le **concierge d'un immeuble résidentiel**, vu comme une maquette 3D en coupe.
Doléances des voisins en temps réel, 2 jauges (argent, réputation), quêtes mystères
résolues en mode **enquête**. Un seul immeuble actif à la fois ; d'autres débloquables plus tard
(réputation/argent). Ton comédie légère, immeuble banal.

## 2. Les 10 décisions — avec l'impact Three.js

| # | Décision | Impact Three.js |
|---|---|---|
| 1 | Moteur | **Three.js (dernier r1xx) + Vite + TypeScript** ; APK via Capacitor si besoin |
| 2 | Scope MVP | 8 appartements (2×4 : RDC + 3 étages, dont 2 atypiques) avec **lore/ton par résident**, **162 quêtes** (10 mini-quêtes par voisin de palier/dessus + arcs de 5 parties suivies par résident : 2 arcs, 1 pour Lucas), 2 cas d'enquête, 3 jauges (argent, réputation, 🧹 entretien de l'immeuble — la jauge de suspicion a été retirée) + confiance par voisin |
| 3 | Visuels | Sprites PNG existants (`public/sprites/`) chargés comme textures sur des planes/`THREE.Sprite` ; look 3D low-poly cartoon (boxes) en complément. Direction artistique de la capture conservée, transposée en 3D |
| 4 | Rythme | Temps réel + pause auto à l'ouverture d'une carte (boucle `requestAnimationFrame`, `clock` stoppé = pause) |
| 5 | Enquête MVP | 1 cas complet : zoom caméra (lerp `OrthographicCamera`), 3 indices cliquables via **Raycaster**, 3 suspects |
| 6 | Immeuble | 2×4 = bâtiment 3D « cutaway » (coupe), 8 pièces visibles, caméra orthographique fixe ; paliers d'évolution visuels (Crise / Niv. 1 / Rénové / Prestige) |
| 7 | Fin de partie | Game over si argent = 0 OU réputation = 0, écran de score (logique identique) |
| 8 | Thème | Identique (résidentiel banal, comédie légère) |
| 9 | Sauvegarde | **localStorage** JSON, auto à chaque action (remplace `persistentDataPath`) |
| 10 | Monétisation | Flag `isFullVersion` côté client (MVP) ; achat one-shot : **Stripe/PayPal** (web) ou **Google Play Billing via plugin IAP Capacitor** (APK). Zéro pub, zéro pay-to-win |

## 3. Concept visuel 3D

- Immeuble = maquette 3D low-poly **en coupe (cutaway)**, caméra **orthographique** fixe :
  même lisibilité que le dollhouse 2D, mais en 3D.
- **Un seul immeuble jouable** (interactif, raycastable) ; l'arrière-plan (texture `background.png`
  sur un grand plane) est non interactif.
- Calques 2D → en 3D : `mesh.renderOrder` + profondeur Z pour le monde ; **UI en DOM/CSS** par-dessus (z-index).
- Marqueurs d'incident = `THREE.Sprite` avec les textures `marker_*.png`, toujours face caméra,
  au-dessus des appartements.
- Mode enquête : overlay DOM plein écran + zoom caméra sur la pièce + indices cliquables (Raycaster).
- Jour/nuit : **cycle complet** piloté par `TimeSystem` (aube → jour → crépuscule → nuit étoilée, poids en
  smoothstep sur la progression du jour de 180 s) : les 3 panoramas `background_day/dusk/night` sont
  fondus en continu + intensité des lumières (ambiante + directionnelle) ; 30 % de pluie au changement de jour.
- Évolution de l'immeuble : paliers 0→3 (Crise, Niv. 1, Rénové, Prestige) calculés par
  `GameRules.buildingTier(réputation, jour, quêtes résolues)` et appliqués dans `Building` (ajouts visuels
  progressifs : plantes en pot, auvent, enseigne lumineuse…).
- Humeurs des PNJ : `Resident.setMood('happy' | 'angry')` selon les choix et la confiance du voisin
  (−2…+3), traduites en teinte/échelle du personnage 3D.

## 4. Écrans & expérience joueur (sprints UI/UX P0–P2)

Boucle complète : **chargement** → **écran titre** → **tutoriel** (1re partie) → **jeu** → pause / réglages → **game over**.

- **Écran titre** (`src/ui/TitleScreen.ts`) : logo, record 🏆, immeuble actif ; boutons Continuer (si
  sauvegarde), Nouvelle partie, Réglages. Le jeu tourne en pause derrière (immeuble illuminé, cycle jour/nuit).
- **Tutoriel** (`src/ui/Tutorial.ts`) : 3 étapes contextuelles déclenchées aux bons moments (doléance →
  choix à impact affiché → mystère/enquête), marqué vu dans `localStorage` (`leconcierge_tuto`).
- **HUD** (`src/ui/UI.ts`) : 3 jauges (💰 argent / ⭐ réputation / 🧹 entretien) avec flèche de tendance ▲/▼ ; en haut à droite
  la pilule **horloge 24h** (heure de l'immeuble calée sur le cycle, aube 6h) + badge **Niv. X · nom du niveau** ; en bas
  `#cta-bar` : pause ⏸, ×1/×5 vitesse, 🧹 **panneau Concierge** (onglets Agenda / Standard / Conseil / Immeuble / Indices,
  la loupe 🔍 ENQUÊTER vit dans la loge) ; file de quêtes en bas (badges `!` / `?`).
- **Fiche de quête** : portrait du voisin, **confiance** (étoiles + libellé, plage −2…+3), description,
  **3 choix avec impact pré-affiché** (💰 / ⭑), bouton « 🔍 Lancer l'enquête » pour les mystères.
- **Enquête guidée** : overlay plein écran avec briefing, zoom caméra sur la pièce, compteur
  « Indices x/3 », 3 indices cliquables (Raycaster), 3 suspects à accuser, ligne d'info.
- **Pause** : Reprendre / Réglages / Quitter vers le titre.
- **Réglages** (`Settings` dans `GameConfig`, persistés `leconcierge_settings`) : sfx, haptique, taille de
  texte S/M/L (dataset sur `<html>`), réduction des mouvements (défaut = `prefers-reduced-motion`, propagée
  au monde 3D), + ligne « Mise à jour : build N — Télécharger l'APK » si un APK plus récent existe.
- **Game over** : jours tenus + quêtes résolues, **médaille** (🥉 ≥ 3 j, 🥈 ≥ 5 j, 🥇 ≥ 10 j, 🎫 sinon),
  record 🏆 persisté (`leconcierge_best` via `SaveSystem.submitScore`), boutons Recommencer / Titre.
- **Feedback** (`src/audio.ts`) : sfx WebAudio synthétisés (tap, quête, indice, succès, erreur, game over),
  `navigator.vibrate`, textes flottants, toasts, flash d'erreur.

## 5. Arborescence projet web (réelle)

```
package.json  vite.config.ts  tsconfig.json  index.html  capacitor.config.ts
public/sprites/*.png          (47 textures : 3 panoramas, façade, logo, hall/paliers + 3 paliers travaux,
                               9 sprites travaux (luminaires/toit), 8 rooms, 8 résidents, 8 portraits, 7 marqueurs)
public/data/*.json            (contenu : residents ×8 avec lore, quests/ ×162 en part-*.json, cases ×2, council ×18 (dont 12 travaux visuels 3 niveaux), contracts, skills, maintenance ×10, residents_pool ×12 + pool_quests_a/b ×36, tutorial, building 2×4)
src/main.ts                   (bootstrap : chargement, scène, boucle, écrans titre/tutoriel, live update)
src/audio.ts                  (sfx WebAudio + haptique)
src/updater.ts                (live update self-hosted v6)
src/core/    GameConfig (+Settings), GameRules, GameManager, SaveSystem, TimeSystem, types, LifeRules (lifesim),
             AdminStats/AdminCharacters/AdminPlanning (admin pure), specialQuests
src/systems/ QuestSystem, ScheduleSystem (planning), LifeSimSystem (lifesim), CouncilSystem (J+4), OccupancySystem,
             CommonAreaSystem, EconomySystem, AllianceSystem, SpecialistSystem, IncidentSystem,
             InvestigationController, BuildingLevelSystem (niveaux 1..5)
src/world/   Building (paliers), BuildingWorks (travaux visuels), Apartment, Resident (humeurs), WorldScene
src/ui/      TitleScreen, Tutorial, ux.ts, templates.ts, viewModels.ts, domHelpers.ts, UiBridge, UI (orchestrateur),
             SheetView/LodgeView/InvestigationView/OverlaysView/PlanningView, AdminView + AdminPlanningView
src/utils/   CameraController (ortho), ArtLoader (TextureLoader), RaycastInput
tests/       43 fichiers Vitest — logique pure (core/systems), UI (jsdom), données JSON, sprites, tailles de fichiers, couverture ≥ 80 %/partie
tools/gen_sprites.py          (sprites pixel art d'origine, sous-ensemble ; Python stdlib)
tools/android-edge-to-edge.mjs  (patch edge-to-edge du thème Android généré, appliqué par la CI après `cap sync`)
docs/
```

## 6. Mapping Unity → Three.js

| Unity (supprimé) | Three.js |
|---|---|
| ScriptableObjects | JSON dans `public/data/` (fetch au boot) ou modules TS |
| Scène `.unity` / GameBootstrap | `main.ts` construit la scène |
| SpriteRenderer | `Mesh(Plane/BoxGeometry)` + `TextureLoader` ; `THREE.Sprite` pour les markers |
| Sorting Layers | `renderOrder` + axe Z ; UI en DOM |
| JsonUtility + persistentDataPath | JSON + `localStorage` |
| Time.timeScale = 0 | pause de l'horloge (delta = 0) |
| IPointerClickHandler | `Raycaster` sur `pointerdown` |
| Caméra orthographique | `THREE.OrthographicCamera` |
| Canvas uGUI / TMPro | DOM/CSS (divs, flex) — responsive natif, touch natif |
| Build APK Unity | `npm run build` → `dist/` ; APK via Capacitor |
| Tests NUnit | Vitest |

## 7. Perf mobile WebGL

- `renderer.setPixelRatio(min(devicePixelRatio, 2))`, antialias désactivable si besoin.
- Low-poly (boxes), 1 lumière directionnelle + ambiante, **ombres off** (ou shadow map 512).
- Textures petites (64–512 px). Pas de post-processing lourd.
- Test sur vrai téléphone (Chrome Android / Safari iOS).

## 8. Sauvegarde

`localStorage["leconcierge_save"]` en JSON, écrite après chaque action (choix / enquête),
rechargée au boot. S'y ajoutent `leconcierge_best` (record de jours), `leconcierge_settings` (réglages),
`leconcierge_tuto` (tutoriel vu) et `leconcierge.apkBuildSeen` / `leconcierge.apkUpdate` (suivi de l'APK).
(IndexedDB si besoin plus tard.)

## 9. Monétisation (démo + déblocage)

- MVP : constante `isFullVersion` côté client + bouton « Débloquer le jeu complet ».
- Paiement one-shot : Stripe/PayPal (web) ou Google Play Billing via plugin Capacitor IAP (APK).
- Idéalement vérification côté serveur du statut payé (note pour plus tard ; MVP = flag local).

## 10. Build, distribution, CI (en place)

- `npm run dev` (Vite HMR) / `npm run build` → `dist/` statique (`tsc --noEmit && vite build`).
- APK Android : `npm run build` puis `npx cap add android` + `npx cap sync android`, ouvrir `android/` dans Android Studio (ou CI avec SDK Android + Gradle). Debug key auto ; keystore release **jamais commité**.
- CI en place : `.github/workflows/web.yml` (détail dans [CI_SETUP.md](CI_SETUP.md)) — `npm install` → `npm test` (Vitest) → `npm run build` → artifact `dist-web` → `cap add/sync` → APK debug versionné (`versionCode`/`versionName` = n° de build) → artifact `concierge-apk` → livrables `releases/` (`apk/concierge-<build>.apk` + `bundle.zip` + `version.json` avec `version`, `build`, `sha`, `builtAt`, `bundleUrl`, `apkUrl` ; rétention : 5 derniers APK) → commit auto **non bloquant** (`continue-on-error`) sur la branche. **Zéro secret, ~2–5 min.** Le workflow Unity/APK a été supprimé.
- Repo privé : pas de GitHub Pages public → distribution par l'APK commité dans `releases/` ou partage privé de `dist/`.

## 11. Sprites

Les 38 PNG sont dans `public/sprites/` (chargés via `TextureLoader`) : `tools/gen_sprites.py` régénère
les sprites pixel art d'origine (sous-ensemble), les textures récentes (panoramas jour/crépuscule,
`room_*`, `lobby_*`, portraits) sont des PNG illustrés déposés directement. Pour les remplacer par des
images IA : même nom de fichier. Voir [SPRITES.md](SPRITES.md).

## 12. Roadmap

0. ✅ Setup projet web (Vite/TS) + portage du MVP (boucle quêtes, jauges, sauvegarde, enquête).
1. ✅ Habillage 3D + style unifié : 8 résidents/appartements, 3e étage (+2 atypiques : observatoire,
   atelier d'inventeur), cycle jour/nuit complet, refonte esthétique façon maquette.
2. ◐ APK Capacitor : build auto CI versionné par n° de build ✅ ; reste : publication store
   (keystore release local, jamais committé).
3. ◐ Contenu : 8 appartements / **162 quêtes** (15 à 20 mini-quêtes par résident : voisin de palier/dessus + arcs de 5 parties) / 2 cas livrés ; reste : autres immeubles débloquables,
   plus de quêtes/cas, mur de liège d'enquête.
4. ⬜ Paiement one-shot (Stripe/PayPal ou Play Billing), vérification serveur.
5. ◐ Audio (sfx ✅), tutoriel (✅), localisation FR/EN (⬜).
6. ✅ Barre de progression de la journée sous le HUD (PR #7) et loge du concierge — vues Agenda &
   Téléphone (PR #8) ; jauge de suspicion supprimée (PR #6).
7. ✅ Mécaniques de profondeur V1/V2/V3 — PA, économie, alliances, occupancy, contrats, panneau 🧹 Concierge,
   mystère global, skills, parties communes (PR #12) ; règles de codage `docs/CODING_RULES.md` (PR #13).
8. ✅ Couverture de tests complète (79 tests, PR #14) + inventaire UI/UX et tests UX/responsive (170 tests au total, PR #15) ;
   régression « enchaînement des arcs » de la PR #12 détectée par les tests et corrigée (voir `docs/REGRESSIONS.md`).
9. ✅ Rythme des quêtes à 18 s + tags jour/nuit (PR #16).
10. ✅ Audit coding rules : tailles < 700 l., zéro cycle, Three.js hors ui/systems/main (PR #17).
11. ✅ Couverture ≥ 80 % par partie de src/ — 313 tests, `npm run test:coverage` (PR #18).
12. ✅ Audit designer UI/UX P0–P2 — stabilité, modales, accessibilité (PR #19, 319 tests).
13. ✅ Absences prises en compte partout, coût de réponse 0–2 PA, anti-répétition (PR #21).
14. ✅ Spécialistes par paliers (prix = délai), quêtes liées, planning 4 jours (PR #22, 354 tests).
15. ✅ UI concierge icon-only, audit emojis, HUD uniforme (PR #20).
16. ✅ Entretien de l'immeuble en quêtes — jauge 🧹, max 2/jour, reportables, société de nettoyage (PR #23, 381 tests).
17. ✅ Audit contenu : arc hors thème `lucas_arc1` supprimé — 162 quêtes (PR #24).
18. ✅ Interface admin 🛠️ + schéma des quêtes imposé par test (PR #25, 415 tests) ; plein écran edge-to-edge safe-area.
19. ✅ Conseil tous les 4 jours (PR #27).
20. ✅ Moral 🫠 / amitié ❤️ des voisins, exclusion à 0, absents masqués en 3D (PR #28, 437 tests).
21. ✅ HUD réorganisé : pause/vitesse en bas, ENQUÊTER dans la loge, pilule PA avec les jauges (PR #29, 441 tests).
22. ✅ 20 résidents (pool de 12), affinités, 36 quêtes perso du pool (PR #30, 447 tests).
23. ✅ Vitesse ×1/×5 (bouton bascule, PR #31).
24. ✅ Vue admin complète : moral/amitié par résident, pool, file détaillée (ordre/criticité/report/urgence), conseil J+4 (PR #32, 458 tests).
25. ✅ Spawns de quêtes répartis sur toute la journée (créneau dayDuration/maxQueue × 0.5–1.5, doublé la nuit) au lieu d'une rafale en début de jour (PR #33, 461 tests).
26. ✅ Frise chronologique graduée 6h / Midi / 18h sur la barre de journée (HUD + agenda), calée sur le cycle jour/nuit via `TimeSystem.hourAt`/`progressAtHour` (PR #35, 466 tests ; PR #34 fermée, remplacée par #35).
27. ✅ Quêtes hors périmètre concierge réorientées vers le foyer interne et les discussions inter-résidents (PR #36, 466 tests).
28. ✅ Visualisateur de personnages dans l'admin — onglet 👤 Personnages, fiches complètes (lore, moral/amitié, quêtes liées) (PR #37, 470 tests).
29. ✅ Horloge 24h en haut à droite du HUD (à la place de « Jn + palier »), calée sur le cycle jour/nuit via `TimeSystem.hourAt` (PR #38, 472 tests).
30. ✅ Niveaux de l'immeuble 1..5 : propreté max 20→100, étages débloqués (rép. 40/60/80), appartements verrouillés en noir, passage = réputation + améliorations du conseil (PR #39, 503 tests).
31. ✅ CI : le workflow ne tourne plus que sur `main` (merge) + manuel — plus de build APK par PR (PR #40).
32. ✅ Agenda façon Outlook — créneaux Matin 4h / Aprèm 4h / Soir 2h (10h/jour), « maintenant » vs « planifier », décroissance du bonus en retard, artisan soi-même vs spécialiste + onglet admin 📅 Planning (PR #41, 532 tests).
33. ✅ Travaux du conseil à impact visuel 3D — 12 travaux (escalier/lumières/toit/isolation × niveaux 1..3), sprites dédiés, appliqués via `BuildingWorks.applyWorks` (PR #42, 543 tests).
34. ✅ Lifesim — simulateur de vie des résidents et de l'immeuble : repos/carrère/avertissements/infestation/fréquentation, sécurité, bruit, cambriolages, label taudis→prestige (PR #43, 584 tests).
35. ✅ Ajustements planning issus des 20 questions : créneaux 7h/13h/19h, bonus vitesse +3/+2/+1/0 selon le retard, heures = coût des quêtes, refuser/annuler avec malus, spécialiste = tout le type (PR #44, 593 tests).
36. ✅ Admin à jour : jauges lifesim (label/sécurité/bruit), tags 🔨 travaux visuels, ligne de vie par personnage ; split AdminView → AdminPlanningView (règle 700 lignes).
37. ✅ Fix post-évolution (PR #45) : quêtes/mécontentement interdits sur étages verrouillés, barres de progression de journée supprimées (HUD/agenda), sélecteur radio des choix + planification forcée — 603 tests.
38. ✅ Écran dédié « 📅 Planifier » hors loge + compte à rebours masqué quand la quête est planifiée (PR #46, 609 tests).
13. ✅ Absences prises en compte partout (vacances/travail bloquent les quêtes sur tous les chemins de spawn, quêtes retirées au départ d'un voisin), coût de réponse 0-2 PA selon la valence (quêtes + accusations), anti-répétition : 1 quête/jour max, arcs uniques, max 2 quêtes d'arc/jour (340 tests).

Sprints UI/UX livrés : **P0** lisibilité/décisions (impacts pré-affichés, flèches de tendance),
**P1** feedback (sfx / haptique / animations / humeurs PNJ / enquête guidée), **P2** écrans (titre,
pause, réglages, game over record+médaille, tutoriel, chargement, accessibilité) — plus le
**live update autonome** depuis GitHub.

## 13. Quickstart

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest
npm run build    # -> dist/
```

Voir le [README](../README.md) pour le gameplay, les commandes complètes et la CI.

## 14. Mise à jour autonome (live update)

La CI publie à chaque build, dans `releases/` (commité auto) : l’APK versionné
`apk/concierge-<build>.apk` (5 derniers conservés) + `bundle.zip` (dist/) + `version.json` (manifeste :
`version` = sha court, `build` = n° de build, `sha`, `builtAt`, `bundleUrl`, `apkUrl`).
L’app (`src/updater.ts`, plugin Capawesome Live Update v6, mode self-hosted) fetch le manifeste au
démarrage (`UPDATE_MANIFEST_URL`), versionne le bundle par `bundleId = "build-<build>"` (repli sur
`version`), le compare à `getCurrentBundle()`, et si plus récent : `downloadBundle({ url: bundleUrl, bundleId })`
+ `setNextBundle({ bundleId })` → appliqué au **prochain lancement** (rollback auto via
`LiveUpdate.ready()`). (`sync()` / `updateUrl` ne servent qu’au mode Capawesome Cloud, pas au self-hosted.)
Un APK plus récent (`build` > dernier build vu) est signalé par un toast au démarrage + une ligne
« Télécharger l’APK » dans les réglages.
Détails + options d’hébergement pour repo privé (jamais de token dans l’APK) : [LIVE_UPDATE.md](LIVE_UPDATE.md).

## 15. Historique

La v1 (Unity 6.6 : prototype C#, scène runtime, CI APK avec licence) a été supprimée sur demande.
L'historique git conserve les commits précédents si besoin de revenir en arrière.

## 15. Fusions récentes sur `main`

- **PR #4 — UI/UX (3 sprints)** : P0 lisibilité/décisions, P1 feedback (sfx, haptique, animations,
  humeurs des PNJ, enquête guidée), P2 écrans (titre, pause, réglages, game over record+médaille,
  tutoriel, chargement, accessibilité).
- **PR #6 — suppression de la jauge de suspicion** : l'indicateur HUD `g-susp` 👁 et toute la mécanique
  associée sont retirés (types, `GameConfig.startSuspicion`, `GameManager`, `GameRules.applyDeltas`,
  `QuestSystem`, `InvestigationController`, données JSON, tests, docs). Il ne reste que les deux jauges
  **argent** et **réputation** ; une mauvaise accusation coûte désormais −5 argent et −5 réputation.
  La mécanique « désigner un suspect » est conservée telle quelle.
- **PR #7 — barre de progression de la journée** : fine barre (3 px) sous le HUD, sur toute la largeur,
  mise à jour à chaque frame, couleur selon la phase (aube violet/pêche, jour ambre/or, crépuscule
  orange/violet, nuit bleu/indigo). Cachée avec le HUD, sans interaction (`pointer-events: none`).
- **PR #8 — loge du concierge (Agenda & Téléphone)** : boutons HUD 📅 **Agenda** et 📞 **Téléphone**
  (badge du nombre d'appels en attente) + deux bottom sheets parchemin (même style que la fiche quête) :
  l'agenda affiche le jour/la phase, la progression de la journée, les rondes de la loge et les
  rendez-vous (file de quêtes en cours) ; le téléphone liste les appels en attente avec pastille
  « Décrocher » qui ouvre la fiche quête. Libellé d'appartement cohérent via
  `GameRules.apartmentLabel(floor, column)` + `Building.labelOf()` (+ test unitaire).

- **PR #10 — lore des 8 résidents + 160 mini-quêtes** : chaque résident a un **lore** et un **ton**
  (normal / comique / absurde) dans `residents.json`, affiché dans la fiche de quête. **167 quêtes au
  total** dans `public/data/quests/` : 10 par voisin de **palier/dessus** (`involves`) et **2 arcs de 5 parties
  suivies** par résident (`chain`/`part`/`parts`/`next` — la suite se déclenche automatiquement via
  `QuestSystem.followups`, label « Partie X/5 » sur carte, bulle et fiche ; seules les parties 1 restent
  dans le pool aléatoire `GameRules.poolQuests`). Marqueurs réutilisant les 7 sprites existants via un
  champ `marker`. Nouveaux tests `tests/QuestData.test.ts` (14 tests au total).
- **PR #11 — conseil syndical, 3ᵉ vue de la loge** : bouton HUD 🏛️ (badge « ! » quand une réunion est en
  attente) + bottom sheet `lodge-sheet` dédiée, même pattern que 📅 agenda et 📞 téléphone. Réunion
  **tous les 4 jours** (`CONFIG.councilInterval` = 4 → J4, J8, J12…) : à chaque nouveau jour de réunion,
  `CouncilSystem.onNewDay()` ouvre automatiquement la loge en pause avec 3 propositions tirées au sort
  dans `public/data/council.json` (améliorations 🔧 de l'immeuble ou règles de copro 📜). Vote :
  `GameRules.councilAcceptChance(réputation, confiance moyenne des voisins)` ; effets persistés dans
  `GameManager.council` (sauvegarde localStorage) : coût/réputation/confiance immédiats, revenu
  quotidien (`GameRules.councilDailyIncome`), et règles « apaisantes » qui ralentissent l'escalade des
  doléances (`GameRules.escalationFactor`, appliqué dans `IncidentSystem` via `gm.escalationFactor`).
  Hors réunion, la vue loge liste les règles et améliorations adoptées + la prochaine réunion
  (`GameRules.nextCouncilDay`). Logique pure testée : `tests/CouncilRules.test.ts`.
  **Travaux à impact visuel (3 niveaux par élément)** : les propositions `kind: "improvement"` portent un champ
  `work: { element, level, asset }` (`escalier` / `lumieres` / `toit` / `isolation`) dans `public/data/council.json`.
  Le niveau n exige le niveau n-1 adopté (`GameRules.canProposeWork`, l'agenda ne tire que les niveaux débloqués) ;
  `GameRules.workLevels` donne le niveau atteint par élément et `BuildingWorks` (`src/world/BuildingWorks.ts`) applique
  le rendu 3D via `Building.applyWorks` appelé dans `syncEvolution` (main.ts) : texture des paliers remplacée par
  `stair_lvlN.png`, luminaires `light_lvlN.png` (halos renforcés la nuit) et décors de toit `roof_lvlN.png`,
  visibles cumulativement (niveau n = groupes 1..n). L'isolation n'a pas d'asset : aucun impact visuel.
  Sprites générés par `tools/gen_works_sprites.py`. Tests : `tests/CouncilRules.test.ts`, `tests/CouncilSystem.test.ts`,
  `tests/GameData.test.ts`, `tests/World.test.ts`, `tests/UiLodge.test.ts`.

- **PR #12 — mécaniques de profondeur V1/V2/V3** (branche `vibe/mecaniques-progression-453df9`) : panneau unique 🧹 **Concierge** en bas (onglets Agenda /
  Standard / Conseil / Immeuble / Indices) remplaçant les 3 boutons HUD loge. V1 : points d'action (`CONFIG.actionPointsPerDay`,
  coût `ap`/`urgence` par quête), reporter conditionné à la confiance (`GameRules.canPostpone`), cascades
  (`cascade` + quêtes spéciales dans `src/core/specialQuests.ts`), occupancy (`OccupancySystem` : horaires fixes `schedule`,
  vacances 3-5 j, vacance 3-10 j puis nouveau voisin depuis `residents_pool.json`), contrats du syndic (`ContractSystem`,
  `contracts.json` : 3 proposés / 1 choisi tous les 4 jours). V2 : économie (`EconomySystem` : charges, loyers selon confiance,
  crédit), alliances dynamiques (`AllianceSystem` + `GameRules.biggestBloc` → bonus de vote au conseil), spécialistes par
  téléphone (`SpecialistSystem`, paliers éco/standard/urgence : le prix fixe le délai — urgence = dans la journée —, interventions planifiées visibles dans l’agenda sur les 4 prochains jours, appels liables à une quête via le champ `specialist`). V3 : mystère global (`clues` persistants, `accusationSuccessChance`, faux
  témoignages si réputation < 30), compétences 3×3 passives (`skills.json`, XP par `xpTrack`), parties communes
  (`CommonAreaSystem` + rondes). Sauvegarde `v: 2` avec migration. Tests : `tests/ProgressionRules.test.ts` (43 tests au total).
- **PR #13 — règles de codage** : nouveau `docs/CODING_RULES.md` (max 700 lignes/fichier, architecture
  modulaire en couches `core/` ← `systems/`/`ui/` ← `world/`/`utils/`, TS strict, tests Vitest, conventions
  Git/CI), référencé dans le README.
- **PR #14 — couverture de tests complète** : 12 fichiers / 79 tests couvrant toutes les fonctionnalités
  (TimeSystem, QuestSystem dont enchaînement des arcs, IncidentSystem, Investigation, CouncilSystem,
  GameManager/SaveSystem, Updater, validation des 5 JSON + sprites). Petits refactors pour testabilité :
  `GameRules.medal()`, `trackApkUpdate` exporté ; `package-lock.json` ajouté au `.gitignore`. Doc corrigée :
  une mauvaise accusation coûte −5 argent **et** −5 réputation.
- **PR #15 — inventaire UI/UX + tests UX/responsive** : `docs/UI_UX.md` mappe chaque fonctionnalité UI à sa
  couverture de tests ; logique d'affichage pure extraite dans `src/ui/ux.ts` (`questLabel`, `trustPill`,
  `deltaInfo`, jauges, `computeBubblePos`, `medalFor`/`gameOverText`, `titleHtml`…) ; +67 tests
  (`UX.test.ts`, `Settings.test.ts`, `DesignResponsive.test.ts` — contrats responsive/z-index/viewport sur
  `index.html` + `style.css`). **Total : 16 fichiers / 170 tests.**
- **PR #16 — rythme des quêtes jour/nuit** : `questInterval` 8 s → **18 s** (≈8 quêtes/jour, dans le budget
  de 12 PA/jour), **moins la nuit** (`nightQuestIntervalMultiplier: 2` → 36 s la nuit, via
  `GameRules.questIntervalForPhase`), champ `when: "day" | "night"` sur les quêtes (28 de nuit, 25 de jour
  taguées dans `public/data/quests/`, filtrées par phase via `GameRules.questAllowedInPhase`), quêtes spéciales de
  vacances différées à la bonne phase (`phaseQueue`). Simulation : ~0,1 échelonnement/jour au lieu de ~10.
  +4 tests (`tests/QuestPhases.test.ts`) — **17 fichiers / 174 tests** au total.
- **PR #17 — audit des coding rules (refactor)** : toutes les violations corrigées. `quests.json` (5711 l.)
  découpé en `public/data/quests/part-01..10.json` + `index.json` (167 quêtes inchangées) ; `style.css` (1316 l.)
  en 5 feuilles ; `UI.ts` (1256 l. → 419 l.) découpé en vues (`SheetView`, `LodgeView`, `InvestigationView`,
  `OverlaysView`, `templates.ts`, `viewModels.ts`, `domHelpers.ts`) + `UiBridge.ts` qui casse les cycles
  `QuestSystem ↔ UI ↔ InvestigationController` ; **Three.js sorti de `ui/`, `systems/` et `main.ts`** (via
  `utils/ScreenProject.ts` et `world/WorldScene.ts`) ; étapes du tutoriel en JSON (`tutorial.json`) + drapeaux
  `SaveSystem.getFlag/setFlag` ; `console.log`, `CONFIG.isFullVersion` et `any` supprimés. Nouveau test
  `tests/FileSize.test.ts` qui épingle la règle des 700 lignes. **18 fichiers / 175 tests**.
- **PR #18 — couverture de tests ≥ 80 % par partie** : audit dans `docs/COVERAGE_AUDIT.md` (28,2 % global
  avant) puis **175 → 313 tests** (+15 fichiers, 33 au total) couvrant systems (postpone/cascade/coûts PA),
  leurre d'enquête, gaps core, `utils/`, `world/` (jsdom + Three.js headless), `ui/` (vues en jsdom), `audio.ts`,
  `initLiveUpdate`. Résultat : 98,4 % statements / 94,5 % fonctions sur `src/` hors `main.ts` ; chaque partie
  (core, systems, ui, utils, world, racine) ≥ 80 % sur statements/lignes/fonctions/branches, vérifié par
  `npm run test:coverage` (`tools/check-coverage.mjs`, exit 1 si seuil non atteint ; devDeps
  `@vitest/coverage-v8` + `jsdom`, `main.ts` exclu du périmètre). Code mort nettoyé (imports/exports inutilisés).
- **PR #19 — audit designer UI/UX P0–P2** : P0 stabilité (réglages accessibles depuis le titre z-61, sortie du
  mode enquête par ✕/fond via `InvestigationController.cancel()`, pause rendue modale z-44, « Nouvelle partie »
  à confirmation 2 clics si sauvegarde, sauvegarde supprimée au game over, bottom sheets à hauteur fixe, bulles
  clampées sous la vraie hauteur du HUD), P1 cohérence (icône 💵 unique, un seul handle/✕ par loge, CTA ENQUÊTER
  grisée sans mystère, parité carte/bulle urgente), P2 accessibilité (cibles ≥ 44 px, contraste AA, ARIA
  progressbar/status/aria-pressed, Échap ferme l'overlay du dessus, Espace = pause, curseur pointer au survol 3D).
  `docs/UI_UX.md` synchronisé. **33 fichiers / 319 tests.**
- **PR #21 — absences partout + coût de réponse 0–2 PA + anti-répétition** : les statuts
  travail/vacances/vacant bloquent les quêtes sur **tous** les chemins de spawn (tirage, suites d'arc
  `followups`, `phaseQueue`, `onNewDay`), repli sans quête sur appartement vacant, quête en cours retirée si le
  voisin part (`OccupancySystem.withdrawPendingQuest`). Coût de réponse 0–2 PA selon les deltas
  (`GameRules.choiceApCost`, badge ⚡ N PA par choix, désactivé si PA insuffisants). Anti-répétition :
  1 fois par quête et par jour (`questSpawnedOn`), arcs uniques (`arcsStarted`) et quota `maxArcQuestsPerDay = 2`.
  Sauvegarde rétrocompatible. +21 tests → **340 tests**.
- **PR #22 — appels de spécialistes par paliers + quêtes liées + planning 4 jours** : paliers éco/standard/urgence
  (`CONFIG.specialistTiers`, prix fixe = délai : urgence −30 💰 dans la journée, standard −12 💰 J+1/J+2,
  éco −6 💰 J+3/J+4), champ `specialist` sur les quêtes (tagué dans les JSON, 12 quêtes), bouton d'appel lié
  depuis la vue Standard, à l'arrivée le spécialiste traite la quête liée (ou la plus urgente du domaine),
  panneau « Planning des interventions (4 prochains jours) » dans l'Agenda. Sauvegarde rétrocompatible.
  **354 tests au total.**
- **PR #20 — UI concierge icon-only + audit emojis** : onglets de la loge en boutons ronds 44 px icon-only
  (libellé en `aria-label`/`title`), suppression des emojis purement décoratifs (✨/🔇/🛠️/🔍 des états vides),
  HUD aligné sur la hauteur des boutons (2,75 rem) pour jauges, pilule jour et pilule PA.
- **PR #23 — entretien de l'immeuble en quêtes** : 3ᵉ jauge HUD 🧹 `g-upkeep` (moyenne des conditions des
  parties communes via `GameRules.buildingUpkeep`, mise à jour sur l'événement `common`). Les **tâches d'entretien**
  (`public/data/maintenance.json` : balayage, vitres, porte, plantes, paliers, ampoule, poubelles de cave, nettoyage cave, toit, grand
  ménage global) **arrivent chaque jour dans la file comme des quêtes** (`maintenanceQuest` + `QuestSystem.spawnQuest`, une seule en
  attente) : **reportables au lendemain sans condition** (`QuestSystem.postpone`), mais **max `CONFIG.maintenanceMaxPerDay` = 2
  traitées soi-même par jour** (`GameRules.canDoMaintenance` + `GameManager.maintenanceDoneToday`, compteur X/2 dans l'onglet 🏠
  Immeuble) ; une tâche **ignorée ou expirée dégrade** la zone (-`CONFIG.maintenanceMissPenalty` 🧹,
  `CommonAreaSystem.onMaintenanceResolved/onMaintenanceMissed`). Si le concierge ne suffit pas : **société de nettoyage** via le
  Standard (`SpecialistKind 'nettoyage'`, -`CONFIG.cleaningCompanyCost` 💰, arrivée 1-4 j, +`CONFIG.cleaningCompanyRestore` 🧹 partout
  à l'arrivée). Faire une tâche rapporte de l'XP **bricolage**. Tests : `tests/MaintenanceRules.test.ts` + ajouts dans `QuestFlows`,
  `CommonAreaSystem`, `SpecialistSystem`, `GameData`, `UiCore`, `UiLodge` — **34 fichiers / 346 tests.**

- **PR #24 — nettoyage de contenu hors thème** : audit de tout le contenu quêtes/enquêtes ; seul l'arc
  `lucas_arc1` (5 parties, action à la fac/en amphi, hors rôle de concierge) est supprimé : **167 → 162 quêtes**
  (`part-03.json`, `building.json`, tests `GameData`/`QuestData` — « au moins 1 arc de 5 parties par résident »
  au lieu de 2), docs synchronisées. 381/381 tests OK.

- **PR #25 — interface admin + schéma des quêtes** : bouton 🛠️ **Admin** (écran titre + pause) → panneau overlay
  4 onglets (📊 jauges, 📋 catalogue des 162 quêtes + état, 🏛️ conseil avec propositions adoptées ✅, 🧩 autres :
  résidents, parties communes, spécialistes, contrat, compétences, cas, indices, alliances, crédit, entretiens).
  Logique pure `src/core/AdminStats.ts` (TDD), rendu `src/ui/AdminView.ts` + `src/admin.css`. Contrat des quêtes
  documenté dans `docs/QUESTS.md` et **imposé par test** (`tests/QuestSchema.test.ts` : clés inconnues interdites,
  ids uniques, enums, sprites existants, mystère ⇔ caseId, intégrité des arcs, cascade valide). 415 tests.
- **Plein écran edge-to-edge** (branche `vibe/plein-ecran-edge-to-edge-6da46b`, sans PR) : jeu en pleine hauteur
  avec marges safe-area en haut (barre système + caméra), `tools/android-edge-to-edge.mjs`, contrats responsive
  mis à jour dans `tests/DesignResponsive.test.ts`.

- **PR #27 — conseil syndical tous les 4 jours** : `CONFIG.councilInterval` 7 → **4** (J4, J8, J12…), toute la
  logique découle du CONFIG (`isCouncilDay`/`nextCouncilDay`, `CouncilSystem`, `ContractSystem`), texte de l'onglet
  Conseil calculé depuis CONFIG. Tests et docs alignés.
- **PR #28 — moral & amitié des voisins + absents masqués en 3D** : deux jauges par voisin 0–100 sauvegardées —
  **moral** 🫠 (quêtes/enquêtes résolues +, échouées − ; à 0 → déménagement immédiat, appartement « à louer ») et
  **aim.é** ❤️ (baseline sociale des affinités + alliances, dérive quotidienne, disputes, sponsor en conseil ;
  à 0 → **exclusion automatique** proposée à l'ordre du jour du prochain conseil, votée à la majorité).
  Jauges affichées dans la fiche voisin et l'onglet 🏠 Immeuble (alerte < 20). Les résidents absents (travail,
  vacances, vacant) sont **masqués en 3D**. 18 nouveaux tests → **437 tests**.

- **PR #29 — réorganisation HUD / barre du bas** : ⏸ pause en bas à gauche, ×1/×5 vitesse en bas à droite
  (`#cta-bar` en `space-between`, 🧹 CONCIERGE centré) ; bouton ENQUÊTER 🔍 retiré du HUD et intégré à la loge
  (onglet 🕵️ Indices, `#btn-lodge-investigate` + badge) ; pilule ⚡ PA déplacée dans la ligne des jauges
  (`.hud-gauges`, après `g-upkeep`). Tutoriel et contrats responsive mis à jour. **441 tests.**

- **PR #30 — 20 résidents possibles, affinités et quêtes du pool** : 8 résidents de base + **12 dans le pool**
  (`residents_pool.json`, +8 nouveaux personnages : Paul le pompier, Inès l'infirmière, M. Leroy, Hugo le
  boulanger, Sofia la violoniste, Amandine la fleuriste, Bruno le coach, M. Van den Berg), chacun avec lore,
  métier, ton, horaire, âge, richesse et **affinités** [-3,3] alimentant `GameRules.baseAffinity` et les alliances
  (qui pèsent sur les votes du conseil). **36 quêtes personnalisées** du pool (`pool_quests_a/b.json`, 3 par
  résident), spawn à l'arrivée du résident. Contrat imposé par `tests/PoolContent.test.ts`. **447 tests.**

- **PR #31 — bouton vitesse ×2 → ×5** : le bouton vitesse du bas (`#cta-bar`) bascule désormais entre
  **×1 et ×5** (`gm.setSpeed(gm.speed > 1 ? 1 : 5)` dans `main.ts`), classe `active` + `aria-pressed`.
- **PR #32 — vue admin complète** : l'overlay admin 🛠️ gagne le détail par résident
  (**moral** 🫠 / **amitié** ❤️ + baseline + statut), le **pool** de résidents candidats, une
  **file d'attente détaillée** (ordre, criticité, report, urgence, appartement) et l'onglet **Conseil** enrichi
  (intervalle J+4, réunions tenues, revenu/jour, facteur d'escalade, propositions avec sponsor, exclusions votées).
  `AdminStats.build` étendu (pur, `src/core/AdminStats.ts`) + `AdminView` + wiring `main.ts` (payload admin :
  floors, poolResidents, poolResidentQuests, file détaillée, phase, dayProgress). 11 nouveaux tests → **458 tests**.
- **PR #33 — spawns de quêtes répartis sur toute la journée** : `GameRules.questNextDelay` tire le délai
  entre 50 % et 150 % du créneau `dayDuration / maxQueue` (≈ 36 s, doublé la nuit), réinitialisé à chaque
  changement de jour — plus de rafale de quêtes dans la première minute. +3 tests → **461 tests**.
- **PR #35 — frise chronologique graduée 6h / Midi / 18h** : la barre de progression de la journée (HUD
  `#day-progress` et agenda `#ag-marks`) affiche des repères `.tl-mark` (tick + label) calés sur le cycle
  jour/nuit via `TimeSystem.DAY_START_HOUR = 6`, `hourAt` / `progressAtHour` et `DAY_TIMELINE_MARKS` dans `ux.ts`
  (injectés par `UI.renderTimelineMarks`). +5 tests → **466 tests**.
  (La PR #34, première version de la même frise 6h/12h/18h, a été fermée comme remplacée par #35.)
- **Simulateur de vie (branche `vibe/lifesim-taudis-7f9def`) — mini-sim immeuble/résidents** :
  `src/core/LifeRules.ts` (pur, testé) + `src/systems/LifeSimSystem.ts` tick **par heure de jeu simulée**
  (24 ticks/jour, donc insensible à la vitesse ×5). Par résident : `occupation` (JSON), **repos** (régénéré
  la nuit, drainé par le **bruit de son appartement** : quêtes actives pondérées par urgence + propagation
  depuis le dessous + parties communes dégradées + infestation/fréquentation douteuse), **performance**
  travail/études (repos × moral × calme), **carrière** (promotion / avertissement / licenciement /
  redoublement / réemploi) qui ajuste le **loyer** encaissé (`EconomySystem` via `LifeRules.rentForResident`).
  Quêtes générées cohérentes dans `specialQuests.ts` : `avertissement`, `licenciement`, `redoublement`,
  `promotion`, `voiture_neuve`, `frequentation_douteuse`, `infestation` (rats/cafards, propagation
  verticale en taudis), + cambriolages de nuit si la **sécurité** est basse. Au changement de jour :
  **score + label de l'immeuble** (entretien 🧹 + sécurité + calme + moral moyen + profil sociologique +
  réputation) → `taudis` / `delabre` / `banal` / `soigne` / `prestige` ; au taudis, les **bons citoyens
  partent volontairement** (`OccupancySystem.voluntaryDepart`) et les **arrivants sont filtrés** vers les
  pauvres/peu recommandables (`LifeRules.poolCandidatesForLabel`, flag `shady`) — revenus de l'immeuble en
  baisse ; au prestige, arrivants aisés. Spawn des quêtes pondéré par l'état du simu (`LifeRules.spawnWeight` :
  nuit bruyante → quêtes de nuit, immeuble dégradé → urgentes). UI : fiche voisin (métier/repos/carrière),
  onglet 🏠 Immeuble (label, sécurité, bruit moyen, par appartement), **icônes d'état 3D** sur les
  appartements (`Apartment.setLifeState` : 💤 😴, 😠 fatigué, 🐀 infesté, 🕶️ fréquentation). Persistance
  complète dans la save (`life`, champs optionnels rétrocompatibles v2). Tests : `tests/LifeRules.test.ts` +
  `tests/LifeSimSystem.test.ts`.
- **PR #36 — quêtes hors périmètre concierge réorientées** : les quêtes qui sortaient du rôle du concierge
  (emprunts entre voisins, objets perdus hors immeuble…) sont réécrites dans le **foyer interne** (loge,
  palier, parties communes) ou en **discussions inter-résidents** de l'immeuble — 11 fichiers JSON de
  `public/data/` réécrits, quêtes toujours 162, schéma inchangé. **466 tests.**

- **PR #37 — visualisateur de personnages (admin 👤)** : nouvel onglet **Personnages** dans l'overlay admin :
  une fiche par personnage connu (résidents installés + candidats du pool) — portrait, lore, métier, ton,
  moral 🫠 / amitié ❤️, affinités, quêtes liées (perso ou impliquant), sponsors au conseil, et s'il habite
  l'immeuble. Logique pure dans `src/core/AdminCharacters.ts` (testable en Node), affichage dans `AdminView`.
  +4 tests → **470 tests**.
- **PR #38 — horloge 24h dans le HUD** : la pilule de jour « Jn + palier » est remplacée par une **horloge 24h**
  (`#clock`, en haut à droite du HUD) affichant l'heure de l'immeuble calée sur le cycle jour/nuit
  (`TimeSystem.hourAt` : aube 6h → p=0) + icône de phase ; le badge de niveau **Niv. X** reste affiché à côté.
  +2 tests → **472 tests**.
- **PR #39 — niveaux de l'immeuble (1..5)** : nouveau `BuildingLevelSystem` — la **propreté max** passe de 20 à 100
  par niveau, les **étages se débloquent** à réputation ≥ 40/60/80 (1er/2e/3e) avec les appartements verrouillés
  affichés **en noir** en 3D et non cliquables ; au départ seuls les résidents du RDC sont installés
  (`gm.allResidents` + filtre `GameRules.isFloorUnlocked`). Le passage de niveau exige la réputation requise +
  les améliorations votées au **conseil syndical** (`buildingLevels.checkLevelUp()` à chaque conseil, `onLevelUp`
  → `building.setLevel`, déblocage des résidents, refresh UI). Onglet 🏠 Immeuble enrichi : niveau, jauge de propreté
  X/max, conditions du niveau suivant. Doc dédiée `docs/NIVEAUX_IMMEUBLE.md`. Badge HUD « Niv. X · nom du niveau ».
  +31 tests → **503 tests**.

- **PR #40 — CI uniquement sur `main`** : suppression du déclencheur `pull_request` dans
  `.github/workflows/web.yml` (chaque PR coûtait 2–5 min de runner facturées sur le repo privé et pushait
  l'APK sur la branche de la PR) ; les livrables auto-commités le sont désormais toujours sur `main`
  (`github.ref_name`). Docs mises à jour (README, `docs/CI_SETUP.md`, `docs/CODING_RULES.md`). **503 tests.**

- **Vue admin à jour des nouveaux éléments (hors PR, commit direct sur `main`)** : audit de l'overlay admin —
  onglet 👤 Personnages (PR #37) et jauges niveau de l'immeuble + propreté X/max (PR #39) déjà présents ;
  ajout de l'**horloge 24h** (🕐 HHhMM via `clockText(dayProgress)`, PR #38) dans la ligne meta `#adm-meta`
  à côté de la phase et du % de journée (`AdminView.show`). Test `UiAdmin.test.ts` complété (p=0.5 → 18h00).
  Docs alignées (README, `docs/UI_UX.md` : 5 onglets). **503 tests.**

- **PR #41 — planning (agenda façon Outlook) + onglet admin 📅 Planning** : la vue **Agenda** de la loge devient une
  grille **jours J..J+4 × créneaux** (🌅 Matin 8h–12h = 4h, 🌇 Aprèm 14h–18h = 4h, 🌙 Soir 20h–22h = 2h → 10h/jour,
  `CONFIG.planningSlots`) ; chaque quête a une durée 0–4h (`hours` JSON ou `GameRules.questHours`) ; « traiter maintenant »
  réserve le premier créneau disponible (débordement), « 📅 Planifier » place la quête dans un créneau choisi
  (`ScheduleSystem`, `GameRules.planningGrid`/`findSlotFor`) ; les entrées en retard subissent une **décroissance du bonus
  de réputation** (`reputationAfterDelay`) et « faire soi-même » rapporte plus (`selfDoneReputation`). Nouvel onglet admin
  **📅 Planning** (`AdminPlanning.ts` : grille, retards) + jauge « emploi du temps X/10h ». Doc `docs/PLANNING.md`.
  +29 tests → **532 tests**.

- **PR #42 — travaux du conseil syndical à impact visuel** : `council.json` passe à 18 propositions (4 règles + 12 travaux
  visuels en 3 niveaux × 4 éléments : escalier, lumières, toit, isolation + 2 améliorations propreté) ; chaque travail a un
  `work: { element, level, asset }` avec sprite dédié (`public/sprites/{stair,light,roof}_lvl{1,2,3}.png`, générés par
  `tools/gen_works_sprites.py`) ; `GameRules.workLevels` + `BuildingWorks.applyWorks` appliquent les niveaux adoptés à la
  scène 3D. Test `GameData.test.ts` ajusté (18 propositions, coûts croissants, assets présents). **543 tests.**
- **PR #43 — simulateur de vie (lifesim)** : nouveau `LifeSimSystem` + `LifeRules` (pur) — repos/carrère/avertissements/
  infestation/fréquentation douteuse par résident, sécurité et bruit par appartement, cambriolages de nuit si la sécurité est
  basse, propagation des infestations, départs au « taudis » ; label de l'immeuble **taudis → délabré → banal → soigné →
  prestige** selon un score (entretien/sécurité/calme/moral/profil). Persisté dans la save (`life`), affiché dans l'onglet
  🏠 Immeuble (ligne `im-life`) et les fiches appartement (🐀 🥷 ⚠️). **584 tests.**
- **PR #44 — ajustements planning (20 questions)** : créneaux décalés à **7h / 13h / 19h** (Matin 7h–11h, Aprèm 13h–17h,
  Soir 19h–21h), **bonus de vitesse +3/+2/+1/0** selon le retard (remplace la décroissance de réputation
  `repDecayPerDay` → `speedBonusByDelay`), durée d'une action = **coût en heures de la quête**, **refuser/annuler une quête
  planifiée avec malus**, spécialiste appelé = **tout le type** concerné. `docs/PLANNING.md` à jour. **593 tests.**
- **Vue admin à jour des nouveaux éléments (hors PR)** : jauges lifesim **label de l'immeuble / sécurité / bruit moyen**
  (`AdminStats.gauges` via `snap.life`), tag **🔨 élément niv.X** sur les propositions de travaux visuels (onglet Conseil),
  ligne de vie par fiche **👤 Personnages** (😴 repos · 💼 carrière · ⚠️ avertissements · 🐀 infesté · 🥷 visites).
  `AdminView` scindé → `AdminPlanningView.ts` (règle des 700 lignes). 5 nouveaux tests. **589 tests**, puis **593** après PR #44.

- **PR #45 — fix post-évolution + sélecteur radio des choix** : 3 bugs corrigés (quêtes et mécontentement interdits
  sur les étages verrouillés / appartements vides ; pilule ⚡ PA retirée du HUD ; planning corrigé pour les créneaux à
  venir) + la fiche quête passe en **sélecteur radio** des choix avec planification forcée. Barres de progression de la
  journée supprimées (HUD `#day-progress` et agenda). +5 tests (`UiSheet.test.ts`) → **603 tests** ; la couverture `ui/`
  était repassée sous les 80 % de branches (79,5 %) après #43–#45, corrigée par ces tests (82,3 %) — logué dans
  `docs/REGRESSIONS.md`.

- **PR #46 — écran dédié « 📅 Planifier » (hors loge)** : la planification sort de la loge du concierge dans un
  **écran dédié** ; le compte à rebours d'une bulle est masqué quand la quête est planifiée (créneau réservé dans
  l'agenda). `docs/PLANNING.md` à jour. +6 tests → **609 tests**.
