# Niveaux de l’immeuble & propreté

L’immeuble a un **niveau** (1..5), distinct du palier visuel (`BuildingTier` 0..3, basé sur la
réputation). Le niveau pilote la **propreté max** et le **déblocage des étages**.

## Règles (pures, `GameRules` — testées dans `tests/BuildingLevel.test.ts`)

| Niveau | Propreté max (`20 x niveau`) | Étages ouverts |
|--------|------------------------------|----------------|
| 1 (départ, **Insalubre**) | 20 | RDC seul (2 résidents du bas) |
| 2 | 40 | + 1er étage |
| 3 | 60 | + 2e étage |
| 4 | 80 | + 3e étage |
| 5 | 100 | tous les étages |

- `isFloorUnlocked(level, floor)` : étage ouvert si `maxClean >= 20 x (étage+1)` (40=1er, 60=2e, 80=3e).
- **Passage de niveau** (`canLevelUp`) : il faut **réputation ≥ seuil** (`CONFIG.levelReputation`)
  **et** assez d’**améliorations de l’immeuble votées au conseil syndical** (`kind: "improvement"`,
  `CONFIG.levelImprovements`). Vérifié à chaque nouveau jour et après chaque vote du conseil
  (`BuildingLevelSystem.checkLevelUp`).
- Au départ, seuls les résidents du RDC sont installés (`main.ts` filtre `residents.json` par étage
  ouvert) ; quand un étage se débloque, le résident nommé de l’étage s’y installe
  (`OccupancySystem.applyUnlockedFloors`), sinon l’appartement passe `vacant` et un voisin du pool arrive.

## Propreté de l’immeuble

- Jauge `gm.cleanliness`, bornée `[0, maxClean(niveau)]`, sauvegardée (`SaveData.cleanliness`).
- **Décroît** de `CONFIG.cleanDecayPerDay` chaque jour ; à 0 l’immeuble est **insalubre** :
  `-CONFIG.insalubrityRepPenalty` réputation et `-CONFIG.insalubrityMoralePenalty` moral de tous les voisins.
- **Remonte** via : ronde (`cleanPerRound`), tâche d’entretien faite soi-même (`cleanPerMaintenance`),
  société de nettoyage (`cleanPerCleaning`), et améliorations votées avec `cleanPerDay`
  (ex. `contrat_nettoyage` dans `council.json` → `GameRules.councilCleanPerDay`).

## Implications (visibles partout)

- **3D** : appartements inoccupés (`vacant`) ou étages verrouillés (`locked`) rendus **noirs**
  (`Apartment.setVacantVisual` / `setLocked`) ; clic désactivé sur les étages verrouillés ; façade
  assombrie au niveau 1 (`Building.setLevel`).
- **UI** : badge HUD `Niv. X · <nom>`, onglet **Immeuble** = niveau, jauge de propreté `clean/max`,
  prérequis du niveau suivant (réputation + améliorations), appartements `🔒` ; onglet **Conseil**
  rappelle la progression « améliorations X/Y + réputation ≥ Z ».
- **Admin** : jauges « Niveau de l’immeuble » et « Propreté de l’immeuble ».
- **Sauvegarde** : `buildingLevel`, `cleanliness`, `residentsSave` (résidents installés, pour la reprise) ;
  migration des vieilles saves via `GameRules.migratedLevel` (niveau déduit du plus haut étage occupé).
- **Économie** : plus d’étages ouverts = plus d’appartements loués = plus de loyers.

## Fichiers clés

- `src/core/GameRules.ts` (règles pures), `src/core/GameConfig.ts` (`CONFIG.buildingMaxLevel`,
  `cleanPerLevel`, `levelReputation`, `levelImprovements`, ...), `src/core/types.ts` (`ApartmentStatus`
  + `locked`, `CouncilProposalData.cleanPerDay`, `SaveData.buildingLevel/cleanliness/residentsSave`)
- `src/systems/BuildingLevelSystem.ts` (niveau + propreté + passage de niveau)
- `src/systems/OccupancySystem.ts` (étages verrouillés, `applyUnlockedFloors`, `syncResidents`)
- `src/world/Building.ts` (`setLevel`), `src/world/Apartment.ts` (rendu noir, `setResident`)
- `src/ui/` (onglet Immeuble, badge, conseil), `src/main.ts` (câblage), `public/data/council.json`
