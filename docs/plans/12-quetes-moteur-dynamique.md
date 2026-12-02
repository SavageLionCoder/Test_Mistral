# Chantier 12 — Moteur dynamique de quêtes, prérequis unifiés & assainissement (Tirage aléatoire)

**Propositions couvertes :** #1 à #9, #36 à #40.

## Objectif ludique & technique
Rendre l'ensemble du catalogue de quêtes **100 % compatible avec les résidents et emplacements aléatoires** (Chantier 07), introduire un moteur de filtrage/variété unifié et verrouiller la qualité par des tests automatisés et un script d'audit.

## Spécification technique

### 1. Géométrie du voisinage (`src/world/Building.ts`)
- Ajouter un helper pur/méthode `neighborOf(apt, relation: 'above' | 'below' | 'sameFloor')`:
  - `above` → appartement occupé (`present`) à `(apt.floor + 1, apt.column)` ;
  - `below` → appartement occupé à `(apt.floor - 1, apt.column)` ;
  - `sameFloor` → autre appartement occupé sur le même `apt.floor`.
- Exposer `floorPosition(apt): 'ground' | 'top' | 'middle'` selon les étages actuellement débloqués.

### 2. Moteur d'interpolation & ciblage dynamique (`src/core/QuestText.ts` + `src/core/types.ts`)
- Étendre `QuestData` (champs optionnels rétrocompatibles) :
  ```ts
  export type NeighborQuery = 'above' | 'below' | 'sameFloor' | 'anyOther' | 'rival' | 'ally' | 'night' | 'noisy';
  export interface QuestRequires {
    minLevel?: number; maxLevel?: number; raining?: boolean;
    phase?: DayPhase | DayPhase[]; floorPosition?: 'ground' | 'top' | 'middle';
    hasAbove?: boolean; hasBelow?: boolean; minOccupied?: number;
    occupationKind?: ResidentData['occupation']['kind'];
    schedule?: ResidentData['schedule']; wealth?: ResidentData['wealth'];
    lifeState?: 'unemployed' | 'tired' | 'lowMorale' | 'highMorale';
    minTrust?: number;
  }
  // Dans QuestData :
  involvesQuery?: NeighborQuery;
  requires?: QuestRequires;
  category?: 'plomberie' | 'bruit' | 'colis' | 'proprete' | 'voisinage' | 'administratif' | 'securite' | 'mystere';
  ```
- Autoriser `residentId: "*"` pour les quêtes génériques éligibles à tout résident satisfaisant `requires`.
- Créer `src/core/QuestText.ts` :
  - `resolveTarget(q, callerApt, building, gm)`: résout `q.involvesQuery` parmi les résidents *réellement présents* (ou réutilise `gm.arcTargets[q.chain]` pour les parties 2..5 d'un arc afin de garder le même antagoniste tout au long de l'arc).
  - `interpolateQuest(q, ctx)`: remplace `{caller}`, `{callerApt}`, `{callerFloor}`, `{target}`, `{targetApt}`, `{targetFloor}`, `{above}`, `{below}`, `{sameFloor}` dans `title`, `description` et chaque `choice.label` / `choice.result`, et renseigne dynamiquement `involves = target.id`.

### 3. Filtrage unifié & anti-répétition (`src/core/QuestFilter.ts` + `src/systems/QuestSystem.ts`)
- Créer `src/core/QuestFilter.ts` :
  - `isEligible(q, ctx)` : évalue tous les champs de `q.requires` (niveau, pluie, phase, position étage, voisin dessus/dessous, profil/rythme/richesse/vie, confiance) + vérifie que `resolveTarget` trouve un voisin valide si `involvesQuery` est défini.
  - `weightFor(q, spawnedOn, categoriesToday)` : retourne `0` si `q.category` a déjà été tirée aujourd'hui (sauf fallback si pool vide) et divise le poids par `4` si `spawnedOn[q.id]` existe déjà (priorité forte aux quêtes jamais vues).
- Persister `arcTargets?: Record<string, string>` dans `SaveData`.

### 4. Assainissement du catalogue existant
- Convertir les **73 quêtes** mentionnant un emplacement figé (`1A`, `2B`, `3e`, `RDC`, `au-dessus`…) pour utiliser les jetons `{callerApt}`, `{targetApt}`, `{above}` + `involvesQuery` / `requires.floorPosition`.
- Convertir les **22 quêtes** nommant un voisin absent de `involves` en `involvesQuery` + `{target}` ou formulation neutre (*« un voisin du palier »*).
- Migrer progressivement les `involves` figés vers `involvesQuery` afin qu'aucune quête ne soit bloquée par un tirage aléatoire.
- Taguer `category` sur tout le catalogue et garder chaque fichier JSON `≤ 500` lignes.

### 5. Outillage & garde-fous (`tools/audit-quests.mjs` + `tests/QuestSchema.test.ts`)
- Créer `tools/audit-quests.mjs` (CLI Node) affichant : choix dominants, mentions d'étages/noms en dur, répartition `xpTrack`/`specialist`/`urgence`/`category`, et (si chemin d'un log JSON de partie passé en argument) les choix pris à `> 90 %`.
- Ajouter dans `tests/QuestSchema.test.ts` une assertion vérifiant **0 emplacement en dur** et **0 nom d'autre résident non déclaré** dans tout le catalogue.

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/QuestDynamic.test.ts` (`QuestText`, `Building.neighborOf`, `QuestFilter.isEligible`, `arcTargets`, anti-répétition `category`) et ajouter les garde-fous anti-hardcoding dans `QuestSchema.test.ts` pour constater les échecs initiaux.
   ```bash
   npx vitest run tests/QuestDynamic.test.ts tests/QuestSchema.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter `QuestText.ts`, `QuestFilter.ts`, `Building.neighborOf`, `tools/audit-quests.mjs` puis assainir les 73 emplacements et 22 noms en dur jusqu’au vert.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau `tests/QuestDynamic.test.ts` : interpolation `{caller}/{target}/{callerApt}`, résolution `above/below/sameFloor`, conservation `gm.arcTargets` sur un arc multi-parties, `QuestFilter.isEligible`, anti-répétition `category` et pondération inédites.
- `node tools/audit-quests.mjs` retourne `0` emplacement en dur et `0` nom étranger non déclaré.
- `npm run typecheck && npm test && npm run build` 100 % verts.
