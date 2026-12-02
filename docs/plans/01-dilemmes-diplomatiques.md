# Chantier 01 — Dilemmes diplomatiques & impacts visibles par voisin

## Objectif ludique
Transformer les doléances en **vrais arbitrages triangulaires (Temps / Argent / Diplomatie)** où le joueur voit immédiatement *qui* il satisfait et *qui* il froisse avant de valider.

## Constat actuel
- `src/systems/AllianceSystem.ts` ajuste `liked` / `alliances` en arrière-plan selon le seul signe de `choice.reputation`, sans que le joueur ne le voie dans la fiche.
- Plusieurs quêtes proposent encore une option gratuite strictement supérieure aux options payantes ou longues.

## Spécification technique

### 1. Modèle de données (`src/core/types.ts`)
Étendre `QuestChoice` avec des champs optionnels rétrocompatibles :
```ts
export interface RelationDelta {
  /** 'caller' = demandeur, 'involves' = voisin impliqué, 'floor' = même étage, 'all' = tous */
  target: 'caller' | 'involves' | 'floor' | 'all';
  trust?: number;
  liked?: number;
}
// Dans QuestChoice :
relations?: RelationDelta[];
cleanliness?: number; // delta direct sur la propreté / parties communes (ex. +6 ou -5)
```

### 2. Application des effets (`src/core/RelationRules.ts` + `src/systems/QuestSystem.ts`)
- Créer un helper pur `src/core/RelationRules.ts` (pour ne pas gonfler `QuestSystem.ts` qui approche 700 lignes) :
  - `resolveChoiceRelations(q, choice, residents, callerApt)`: si `choice.relations` est défini, retourne la liste résolue `{ residentId, name, trust, liked }[]`.
  - Fallback intelligent pour les quêtes existantes avec `q.involves` et sans `choice.relations` :
    - choix rapide gratuit ou autoritaire → demandeur `+1 trust / +4 liked`, `involves` `-1 trust / -4 liked` ;
    - choix de médiation (`hours >= 2`) ou payant (`money < 0`) → demandeur `+1 trust / +3 liked`, `involves` `+1 trust / +3 liked` ;
    - choix négatif (`reputation < 0`) → demandeur `-1 trust / -5 liked`, `involves` `+2 liked`.
- Dans `QuestSystem.resolveChoice`, déléguer l'application des deltas `trust`/`liked` et `cleanliness` (via `gm.commonAreas`) à `RelationRules`, et éviter le double comptage dans `AllianceSystem.onQuestResolved`.

### 3. Affichage lisible dans la fiche (`src/ui/SheetView.ts` + `src/style.css`)
- Sous chaque option radio de `SheetView.renderChoices`, afficher les **pastilles d'impact par voisin** (ex. `Mme Dubois +1 confiance`, `Lucas -1 confiance`, `Propreté +6`), colorées positivement/négativement.
- Conserver les tags existants (`⏱ Xh`, `-X F`, `+X F résidence`, `+X rép.`).

### 4. Rééquilibrage ciblé du catalogue (`public/data/quests/part-1.json` & `part-2.json`)
- Auditer les 25–30 quêtes de début de partie (Niv. 1–2, notamment les disputes avec `involves` et les choix à option gratuite dominante).
- Vérifier que chaque quête auditée respecte la règle : **aucune option ne domine strictement une autre** sur les 3 axes (Temps, Argent, Relations/Réputation).

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/RelationRules.test.ts` (résolution `choice.relations`, fallback dispute `involves`, rendu des pastilles nominatives dans `SheetView`) et lancer la commande ci-dessous pour vérifier l’échec initial.
   ```bash
   npx vitest run tests/RelationRules.test.ts tests/UiSheet.test.ts tests/QuestSchema.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter `src/core/RelationRules.ts`, le branchement dans `QuestSystem` / `AllianceSystem`, l’affichage dans `SheetView` puis rééquilibrer les quêtes auditées.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau fichier `tests/RelationRules.test.ts` :
  - vérifie la résolution explicite `choice.relations` (`caller`, `involves`, `floor`, `all`),
  - vérifie le fallback automatique sur une dispute (`involves`),
  - vérifie que `SheetView` rend les pastilles nominatives des voisins impactés.
- `tests/QuestSchema.test.ts` et `tests/FileSize.test.ts` restent verts.
