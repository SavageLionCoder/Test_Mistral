# Chantier 07 — Tirage aléatoire des résidents au démarrage & Casting d'emménagement

## Objectif ludique
Assurer que **chaque nouvelle partie ait un casting et une géographie uniques** (jamais les mêmes voisins aux mêmes étages) et permettre au joueur de **choisir ses nouveaux locataires** quand un appartement se libère ou se débloque.

## Constat actuel
- `public/data/residents.json` assigne un `apartment: 0..7` fixe (ex. Mme Dubois toujours au 0, Lucas toujours au 1), et `residents_pool.json` ne sert qu'aux remplacements ultérieurs.
- `OccupancySystem` remplit automatiquement un appartement vacant avec un résident aléatoire, sans choix du joueur.

## Spécification technique

### 1. Tirage aléatoire au démarrage (`src/core/ResidentDraft.ts` + `src/main.ts` + `src/core/SaveSystem.ts`)
- Créer un module pur `src/core/ResidentDraft.ts` :
  - `draftInitialResidents(coreResidents, poolResidents, unlockedIndices, rng)`:
    - Fusionne le vivier complet (`residents.json` + `residents_pool.json`) en conservant la compatibilité des quêtes :
      - garantit que les résidents tirés ont tous un catalogue de quêtes disponible (vérifier `quests` + `pool_quests_a/b`),
      - tire `unlockedIndices.length` résidents (2 au Niv. 1) **sans doublon**, avec diversité d'horaires (au moins 1 `home` ou mixte pour que la façade vive dès J1),
      - mélange les indices d'appartements débloqués (`unlockedIndices`) et réassigne dynamiquement `resident.apartment = aptIndex`.
    - Les résidents non tirés rejoignent le vivier des futurs candidats (`gm.candidatePoolIds`).
  - **Persistance impérative :** sauvegarder l'affectation `{ [aptIndex]: residentId }` dans `SaveData` (`residentPlacement?: Record<string, string>`) afin qu'un rechargement restaure exactement les mêmes voisins aux mêmes appartements.
  - **Rétrocompatibilité :** si `residentPlacement` est absent d'une vieille sauvegarde, retomber sur l'affectation par défaut `r.apartment`.
- **Quêtes et références d'étage :** vérifier que `QuestSystem` et `Building.apartmentOfResident(id)` résolvent toujours l'appartement dynamiquement (déjà le cas pour `apartmentOfResident`, vérifier qu'aucune quête ne hardcode un numéro d'appartement incompatible).

### 2. Casting d'emménagement — 2 dossiers de candidats (`src/systems/OccupancySystem.ts` + `src/ui/LodgeView.ts`)
- Lorsque qu'un appartement vacant arrive en fin de vacance (`daysLeft === 0`) OU qu'un nouvel étage se débloque (passage Niv. 2/3/4/5) :
  - Au lieu d'installer automatiquement un locataire, `OccupancySystem` génère **2 dossiers de candidats** tirés du vivier non installé (`gm.pendingCandidates[aptIndex] = [resIdA, resIdB]`), et affiche un toast + badge sur l'onglet **Immeuble**.
- Chaque dossier (calculé via `ResidentDraft.candidateCard(res, neighborsOnFloor)`) expose clairement **3 axes de choix** :
  - **Loyer journalier** (`LifeRules.rentForResident` : `3 F`, `4 F` ou `6 F/j`),
  - **Rythme & profil** (`schedule`: jour / nuit / foyer, métier, trait marquant),
  - **Synergie / Risque avec l'étage** : compare `res.affinities` avec les voisins déjà présents sur l'immeuble (`+1 affinité avec Karim`, `Tension possible avec Mme Dubois`, ou trait lié à `tone`/`schedule` : ex. noctambule = risque bruit mais meilleur loyer).
- Dans `LodgeView` (onglet **Immeuble**, en haut de la section Appartements) :
  - Carte dédiée `Dossier d'emménagement · Appartement 2A` avec 2 cartes cliquables **« Accepter ce dossier »**.
  - Si le joueur ne choisit pas sous 2 jours, le syndic tranche (ou l'appartement reste vacant sans loyer — incitation naturelle à choisir vite !).

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/ResidentDraft.test.ts` (tirage varié sans doublon, persistance `residentPlacement`, choix parmi 2 dossiers candidats) et confirmer l’échec initial.
   ```bash
   npx vitest run tests/ResidentDraft.test.ts tests/OccupancySystem.test.ts tests/SaveSystem.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter `src/core/ResidentDraft.ts`, le branchement au démarrage (`main.ts` + `SaveSystem`), `OccupancySystem` et la carte de Casting dans `LodgeView`.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau fichier `tests/ResidentDraft.test.ts` :
  - deux parties avec `rng` différents produisent des résidents et emplacements différents ;
  - aucun résident dupliqué entre appartements et `candidatePool` ;
  - `SaveSystem` restaure exactement le placement aléatoire au rechargement ;
  - `OccupancySystem` propose 2 candidats à l'ouverture d'un logement et installe le candidat choisi à l'appartement exact (avec mise à jour 3D `apt.setResident`).
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
