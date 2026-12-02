# Chantier 18 — Montée en gamme & Détérioration visibles (3D Art Déco portrait & Standing)

**Propositions retenues (15/20) :** `3.1, 3.3, 3.4, 3.5, 3.6, 3.7, 3.9, 3.12, 3.13, 3.14, 3.15, 3.16, 3.17, 3.18, 3.20`.
*(Écartées car déjà en place ou hors champ sur portrait mobile : 3.2 hall déjà géré par `BuildingEvolution`, 3.8 commerces latéraux hors champ portrait, 3.10 faune coûteuse/invisible, 3.11 mobilier intérieur trop fin sur téléphone, 3.19 avis textuels redondants.)*

## Objectif ludique
Rendre immédiatement **palpable à l'œil nu** (dans le cadrage portrait mobile Art Déco 1925) l'état de l'immeuble — qu'il s'embellisse vers le prestige ou qu'il glisse vers l'insalubrité — et lier cet état à des conséquences économiques concrètes.

## Spécification technique

### 1. Indice de Standing & Effets systémiques (`src/core/StandingRules.ts` + `src/systems/EconomySystem.ts`)
Créer un module pur `src/core/StandingRules.ts` :
- **5 paliers nommés (`3.14`)** calculés depuis `buildingLevel`, moyenne de `gm.commonAreas` et nombre de travaux votés :
  1. `Délaissé` (score `< 30`)
  2. `Modeste` (`30–49`)
  3. `Coquet` (`50–69`)
  4. `Bourgeois` (`70–84`)
  5. `Prestige Art Déco` (`>= 85`)
  - Affiché en badge de prestige dans l'en-tête de `#pane-immeuble` (Plan 11).
- **Multiplicateur de loyers & candidats VIP (`3.15`)** :
  - `Bourgeois` → `+1 F/appartement` ; `Prestige Art Déco` → `+2 F/appartement` et débloque des candidats VIP (+loyer) dans le Casting (Plan 07).
  - `Délaissé` → `-1 F/appartement` (min `1 F`) et candidats plus exigeants en réparations.
- **Arrêté d'insalubrité (`3.16`)** : si la moyenne des parties communes reste `< 25` pendant 2 jours consécutifs (`gm.insalubriteDays`), activer `gm.insalubriteActive = true` → bandeau rouge discret, loyers réduits de `30 %` et amende `-10 F` ; levé dès que la moyenne remonte `>= 50`.
- **Prix de la plus belle façade (`3.17`)** : si la moyenne reste `>= 80` pendant 3 jours consécutifs (1× par cycle de 6 jours), récompense mairie `+15 F`, `+5 rép.` et facteur d'escalade réduit de `25 %` pendant 3 jours.
- **Fragilité aux intempéries (`3.18`)** : les jours de pluie (`time.raining`), si la condition moyenne est `< 50`, doubler la probabilité de panne météo/infiltration ; si `>= 75`, aucune dégradation supplémentaire due à la pluie.

### 2. Transformations 3D Art Déco centrées sur le cadrage portrait (`src/world/BuildingEvolution.ts`, `src/world/DioramaStreet.ts`, `src/world/Apartment.ts`)
S'appuyer sur l'architecture existante (`LEVEL_FRAME_COLORS`, `BuildingWorks`, `DioramaStreet`) en gardant `< 40` primitives ajoutées au total (60 FPS mobile) :
- **Patine & dégradation PBR des murs (`3.1`)** : moduler la couleur/rugosité des matériaux de façade (`BuildingEvolution.setCleanliness(avg)`) : sous `50`, façade assombrie/ternie + quelques décals légers d'humidité ; au-dessus de `80`, pierre lumineuse et dorures laiton éclatantes.
- **Balcons, jardinières & ferronneries progressives (`3.3`)** : activer par niveau (`Niv. 3+` et `cleanliness >= 60`) des jardinières fleuries et stores rayés Art Déco sur les balcons centraux visibles en portrait.
- **Toiture vivante (`3.4`)** : en état dégradé (`toit < 45`), incliner légèrement 2 tuiles/antenne ; en standing élevé (`Niv. 3+` et `toit >= 75`), allumer une guirlande dorée chaude / verrière sur le couronnement.
- **Plaque d'entrée évolutive (`3.5`)** : petite plaque centrée au-dessus de la porte cochère (visible en permanence) qui passe du gris terne (*Délaissé*) au laiton doré brillant avec halo discret (*Prestige Art Déco*).
- **Trottoir, poubelles & premier plan de rue (`3.6`, `3.9`)** : devant l'entrée dans `DioramaStreet` (zone centrale toujours dans le cadre portrait), afficher 2–3 sacs poubelles si `avg < 45` vs bacs topiaires fleuris + passage d'une silhouette/voiture 1925 élégante si `standing >= Bourgeois`.
- **Éclairage architectural & lampadaire (`3.7`)** : si `avg < 45`, faire vaciller légèrement 1 lanterne lotus de la rue (teinte froide) ; si `standing >= Bourgeois`, activer 2 spots rasants chauds qui subliment la façade la nuit.
- **Posture & rideaux des logements (`3.12`)** : rideaux mi-clos / lumière tamisée sur un logement en détresse (`morale < 25`) vs fenêtre chaleureuse et silhouette détendue si `morale >= 75`.
- **Célébration de montée de niveau (`3.13`)** : lors du passage au niveau supérieur (`BuildingLevelSystem`), lancer un court cadrage caméra sur le nouvel étage + burst de particules dorées Art Déco + son festif.

### 3. Ambiance audio évolutive (`3.20` — `src/audio/`)
- Ajuster subtilement les sons d'ambiance synthétisés selon le standing (discret souffle/grésillement en état *Délaissé* vs accord Art Déco chaleureux au lever du jour en *Bourgeois / Prestige*), respectant strictement le bouton Sons.

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/StandingRules.test.ts` (5 paliers de standing, loyers/VIP, Arrêté d’insalubrité, Prix façade, fragilité pluie) et les tests 3D dans `World.test.ts`, puis confirmer l’échec initial.
   ```bash
   npx vitest run tests/StandingRules.test.ts tests/World.test.ts tests/EconomySystem.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter `StandingRules.ts`, les branchements `EconomySystem`/`SaveSystem`, les évolutions 3D portrait dans `BuildingEvolution`/`DioramaStreet`/`Apartment` et l’audio.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau `tests/StandingRules.test.ts` :
  - calcul exact des 5 paliers de standing et des modificateurs de loyers ;
  - déclenchement et levée de l'*Arrêté d'insalubrité* (2j `< 25`, levé `>= 50`) ;
  - attribution du *Prix de la plus belle façade* (3j `>= 80`) ;
  - persistance des compteurs `insalubriteDays`, `insalubriteActive`, `highCleanDays` dans `SaveSystem`.
- `tests/World.test.ts` : `BuildingEvolution.setCleanliness(20)` vs `(90)` et `DioramaStreet.setStanding(...)` basculent proprement les groupes visuels sans erreur ni allocation par frame.
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
