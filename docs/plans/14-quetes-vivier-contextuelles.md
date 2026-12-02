# Chantier 14 — Équité du vivier, quêtes contextuelles (météo, horaires, vie) & spécialistes

**Propositions couvertes :** #10 à #16, #31 à #35.

## Objectif ludique
Garantir qu'une partie reste riche et variée **quel que soit le tirage de résidents**, relier les quêtes au monde vivant (pluie, nuit, niveau d'immeuble, simulateur de vie) et rendre tous les spécialistes utiles.

## Spécification technique

### 1. Compléter les 12 résidents de `residents_pool.json` (#10, #11)
- Actuellement, les 12 résidents du pool (`nina`, `roger`, `sarah_jeune`, `enzo`, `paul`, `ines`, `leroy`, `hugo`, `sofia`, `amandine`, `bruno`, `vandenberg`) n'ont que **3 quêtes chacun**.
- Ajouter **+5 quêtes par résident du pool** (60 quêtes au total), incluant pour chacun :
  - **1 mini-arc narratif en 3 parties** (`chain`, `part: 1..3`, avec au moins 1 embranchement `choice.next` ou cascade),
  - **2 quêtes indépendantes** exploitant leur métier/horaire (`involvesQuery` dynamique, 0 nom/étage en dur).
- Répartir proprement en fichiers ≤ 500 lignes : `public/data/pool_quests_c.json`, `pool_quests_d.json`, `pool_quests_e.json` (et charger cette liste via `main.ts` / manifeste).

### 2. Quêtes universelles liées aux profils & au simulateur de vie (#12, #13, #14, #15, #16)
Créer `public/data/generic_quests.json` (~24 quêtes `residentId: "*"`, ≤ 500 lignes) filtrées par `QuestFilter.isEligible` (Chantier 12) :
- **Par archétype (`requires.occupationKind`)** : 2 quêtes chacun pour `retired`, `study`, `work` (+ `artist` si présent).
- **Par rythme (`requires.schedule`)** : 2 quêtes `night` (livraisons tardives, tapage décalé), 2 `home` (surveillance hall, visites), 2 `day` (colis bureau, accès artisan).
- **Par richesse (`requires.wealth`)** : 3 quêtes `rich` (exigences haut standing à gros pourboire), 3 quêtes `poor` (entraide, étalement de charges, bricolage solidaire).
- **Par état de vie (`requires.lifeState`)** : 4 quêtes déclenchées quand un voisin est au chômage (`unemployed`), surmené (`tired`), en baisse de moral (`lowMorale`) ou en réussite (`highMorale`).
- **Quêtes d'arrivée / intégration (#16)** : 3 quêtes `arrival` déclenchables dans les 24h après l'installation d'un nouveau locataire via le Casting (Chantier 07) — remise des badges, présentation au palier, déménageurs dans l'escalier.

### 3. Quêtes météo, horaire, niveau & extension immeuble (#31 à #35)
- **Météo & temporalité (`public/data/weather_quests.json`, ~18 quêtes)** :
  - 8–10 quêtes `requires.raining: true` (infiltration toiture `floorPosition: 'top'`, hall glissant, cave humide, gouttière bouchée, parapluies perdus).
  - 8 quêtes `requires.phase` : matin/aube (`dawn`/`day` : poubelles, livraisons), crépuscule (`dusk` : minuterie/éclairage), nuit (`night` : tapage, digicode, alarme).
- **Échelonnement par niveau (`requires.minLevel` / `maxLevel`)** :
  - Ajouter 6 crises de grande copropriété (`minLevel: 3`) : ascenseur bloqué, chaudière collective, contrôle sécurité incendie, local vélos saturé, ravalement, conflit assemblée.
- **Extension `public/data/concierge_quests.json` (12 → 24 quêtes)** :
  - Ajouter 12 nouvelles quêtes parties communes/rue (travaux trottoir, tournage cinéma devant la façade, brocante, contrôle extincteurs, dératisation cave, boîte à livres hall, etc.) ; scinder en `concierge_quests_2.json` si le fichier dépasse 550 lignes.
- **Rééquilibrage spécialistes (#31)** :
  - Garantir dans les nouveaux lots au moins **+6 pannes `serrurier`**, **+6 affaires `detective`**, **+6 sinistres `nettoyage`** (dégât poubelles, suie, inondation hall), et trancher proprement le cas `electricien` (soit ajouter le bouton métier `electricien` dans `GameConfig` + `LodgeView`, soit mapper explicitement les pannes électriques sur un spécialiste dédié et le tester).

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Mettre à jour `tests/PoolContent.test.ts` pour exiger `>= 8` quêtes et 1 arc par résident du pool, `>= 24` quêtes immeuble et la présence des lots génériques/météo/spécialistes ; vérifier l’échec initial.
   ```bash
   npx vitest run tests/PoolContent.test.ts tests/QuestSchema.test.ts tests/FileSize.test.ts
   ```
2. **Vert (implémentation minimale)** : Rédiger `pool_quests_c/d/e.json`, `generic_quests.json`, `weather_quests.json`, étendre `concierge_quests` et brancher leur chargement proprement.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Mise à jour de `main.ts` (chargement des nouveaux fichiers JSON sans dépasser 700 lignes — extraire `src/core/DataLoader.ts` si nécessaire).
- `tests/PoolContent.test.ts` : chaque résident du pool dispose d'au moins 8 quêtes et 1 arc narratif ; `concierge_quests` compte ≥ 24 quêtes.
- `tests/QuestSchema.test.ts` + `node tools/audit-quests.mjs` : 0 erreur de schéma, 0 choix dominant, 0 nom/étage en dur, répartition équilibrée des spécialistes.
- `tests/FileSize.test.ts` : tous les fichiers JSON et TS `≤ 700` lignes.
