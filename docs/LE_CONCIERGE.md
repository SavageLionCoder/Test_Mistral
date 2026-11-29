# Le Concierge — doc de synthèse (v2 — moteur Three.js)

Jeu de gestion/simulation 3D pour navigateur mobile/desktop, développé avec un workflow IA.
**Changement de stack acté : Unity 6.6 supprimé → Three.js (WebGL) + Vite + TypeScript.**
Les 14 sprites PNG générés sont conservés et réutilisés comme textures (`public/sprites/`).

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
| 2 | Scope MVP | Inchangé : 6 appartements (2×3), 5 quêtes, 1 cas d'enquête, 2 jauges |
| 3 | Visuels | Sprites PNG existants (`public/sprites/`) chargés comme textures sur des planes/`THREE.Sprite` ; look 3D low-poly cartoon (boxes) en complément. Direction artistique de la capture conservée, transposée en 3D |
| 4 | Rythme | Temps réel + pause auto à l'ouverture d'une carte (boucle `requestAnimationFrame`, `clock` stoppé = pause) |
| 5 | Enquête MVP | 1 cas complet : zoom caméra (lerp `OrthographicCamera`), 3 indices cliquables via **Raycaster**, 3 suspects |
| 6 | Immeuble | 2×3 = bâtiment 3D « cutaway » (coupe), 6 pièces visibles, caméra orthographique fixe |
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
- Jour/nuit : variation de la couleur de fond + intensité des lumières (ambiante + directionnelle), pas de Light2D.

## 4. Arborescence projet web (réelle)

```
package.json  vite.config.ts  tsconfig.json  index.html
public/sprites/*.png          (14 sprites existants, textures)
public/data/*.json            (contenu : residents, quests, cases, buildings)
src/main.ts                   (bootstrap : scène, boucle, UI)
src/core/    GameConfig, GameRules (pur, testé), GameManager, SaveSystem(localStorage), TimeSystem
src/systems/ QuestSystem, IncidentSystem, InvestigationController, CouncilSystem (conseil syndical)
src/world/   Building, Apartment, Resident  (meshes three.js)
src/ui/      HUD, QuestQueue, QuestSheet, Investigation, GameOver  (DOM/CSS)
src/utils/   CameraController (ortho), ArtLoader (TextureLoader), RaycastInput
tests/       Vitest sur la logique pure (GameRules, quêtes)
tools/gen_sprites.py          (régénère public/sprites, OUT déjà mis à jour)
docs/
```

## 5. Mapping Unity → Three.js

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

## 6. Perf mobile WebGL

- `renderer.setPixelRatio(min(devicePixelRatio, 2))`, antialias désactivable si besoin.
- Low-poly (boxes), 1 lumière directionnelle + ambiante, **ombres off** (ou shadow map 512).
- Textures petites (64–512 px). Pas de post-processing lourd.
- Test sur vrai téléphone (Chrome Android / Safari iOS).

## 7. Sauvegarde

`localStorage["leconcierge_save"]` en JSON, écrite après chaque action (choix / enquête),
rechargée au boot. (IndexedDB si besoin plus tard.)

## 8. Monétisation (démo + déblocage)

- MVP : constante `isFullVersion` côté client + bouton « Débloquer le jeu complet ».
- Paiement one-shot : Stripe/PayPal (web) ou Google Play Billing via plugin Capacitor IAP (APK).
- Idéalement vérification côté serveur du statut payé (note pour plus tard ; MVP = flag local).

## 9. Build, distribution, CI (en place)

- `npm run dev` (Vite HMR) / `npm run build` → `dist/` statique (`tsc --noEmit && vite build`).
- APK Android : `npm run build` puis `npx cap add android` + `npx cap sync android`, ouvrir `android/` dans Android Studio (ou CI avec SDK Android + Gradle). Debug key auto ; keystore release **jamais commité**.
- CI en place : `.github/workflows/web.yml` (détail dans [CI_SETUP.md](CI_SETUP.md)) — `npm install` → `npm test` (Vitest) → `npm run build` → artifact `dist-web` → `cap add/sync` → `gradlew assembleDebug` → artifact `concierge-apk` → commit auto de `releases/apk/concierge-<build>.apk` (version = n° de build, 5 derniers conservés) sur la branche. **Zéro secret, ~2–5 min.** Le workflow Unity/APK a été supprimé.
- Repo privé : pas de GitHub Pages public → distribution par l'APK commité dans `releases/` ou partage privé de `dist/`.

## 10. Sprites

Les 14 PNG restent dans `public/sprites/` (chargés via `TextureLoader`), régénérables avec
`tools/gen_sprites.py` (chemin de sortie mis à jour). Pour les remplacer par des images IA :
même nom de fichier. Voir [SPRITES.md](SPRITES.md).

## 11. Roadmap

0. Setup projet web (package.json, Vite, TS) + portage du MVP (boucle quêtes + jauges + sauvegarde + enquête).
1. Habillage 3D (textures existantes sur les meshes, markers en sprites).
2. APK Capacitor + store (keystore release local).
3. Autres immeubles débloquables, plus de quêtes/cas, mur de liège d'enquête.
4. Paiement one-shot (Stripe/PayPal ou Play Billing), vérification serveur.
5. Audio ✅, tutoriel ✅ (faits) — reste : localisation FR/EN.

## 12. Quickstart

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # Vitest
npm run build    # -> dist/
```

Voir le [README](../README.md) pour le gameplay, les commandes complètes et la CI.

## 13. Mise à jour autonome (live update)

La CI publie à chaque build, dans `releases/` (commité auto) : l’APK versionné
`apk/concierge-<build>.apk` (5 derniers conservés) + `bundle.zip` (dist/) + `version.json` (manifeste :
`build` = n° de build, `apkUrl`, `bundleUrl`). L’app (`src/updater.ts`, plugin Capawesome Live Update)
vérifie le manifeste au démarrage, applique le nouveau bundle (bundleId = n° de build) au
**prochain lancement** (rollback auto), et signale un nouvel APK dans les réglages.
Détails + options d’hébergement pour repo privé (jamais de token dans l’APK) : [LIVE_UPDATE.md](LIVE_UPDATE.md).

## 14. Historique

La v1 (Unity 6.6 : prototype C#, scène runtime, CI APK avec licence) a été supprimée sur demande.
L'historique git conserve les commits précédents si besoin de revenir en arrière.

## 15. Fusions récentes sur `main`

- **PR #4 — UI/UX (3 sprints)** : P0 lisibilité/décisions, P1 feedback (sfx, haptique, animations,
  humeurs des PNJ, enquête guidée), P2 écrans (titre, pause, réglages, game over record+médaille,
  tutoriel, chargement, accessibilité).
- **PR #6 — suppression de la jauge de suspicion** : l'indicateur HUD `g-susp` 👁 et toute la mécanique
  associée sont retirés (types, `GameConfig.startSuspicion`, `GameManager`, `GameRules.applyDeltas`,
  `QuestSystem`, `InvestigationController`, données JSON, tests, docs). Il ne reste que les deux jauges
  **argent** et **réputation** ; une mauvaise accusation coûte désormais uniquement −5 réputation.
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
- **Conseil syndical — 3ᵉ vue de la loge** : bouton HUD 🏛 (badge « ! » quand une réunion est en attente) +
  bottom sheet `lodge-sheet` dédiée, même pattern que 📅 agenda et 📞 téléphone. Réunion **tous les 7 jours**
  (`CONFIG.councilInterval` = 7 → J7, J14, J21…) : à chaque nouveau jour de réunion, `CouncilSystem.onNewDay()`
  ouvre automatiquement la loge en pause avec 3 propositions tirées au sort dans `public/data/council.json`
  (améliorations 🔧 de l'immeuble ou règles de copro 📜). Vote : `GameRules.councilAcceptChance(réputation,
  confiance moyenne des voisins)` ; effets persistés dans `GameManager.council` (sauvegarde localStorage) :
  coût/réputation/confiance immédiats, revenu quotidien (`GameRules.councilDailyIncome`), et règles
  « apaisantes » qui ralentissent l'escalade des doléances (`GameRules.escalationFactor`, appliqué dans
  `IncidentSystem` via `gm.escalationFactor`). Hors réunion, la vue loge liste les règles et améliorations
  adoptées + la prochaine réunion (`GameRules.nextCouncilDay`). Logique pure testée : `tests/CouncilRules.test.ts`.

