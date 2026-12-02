# Chantier 13 — Équilibrage des choix, cascades, embranchements & options de build

**Propositions couvertes :** #17 à #24.

## Objectif ludique
Faire de **chaque quête** un choix intéressant (zéro réponse évidente), récompenser le build du joueur (compétences / équipements) et donner des **conséquences tangibles** aux décisions (cascades J+1, embranchements d'arcs, prises de risque).

## Spécification technique

### 1. Schéma étendu des choix (`src/core/types.ts`)
Ajouter les champs optionnels suivants à `QuestChoice` :
```ts
next?: string; // embranchement d'arc spécifique à ce choix (prioritaire sur q.next)
cascade?: string; // suite/incident J+1 spécifique à ce choix (ex. sur solution bâclée)
requiresSkill?: { track: SkillTrack; level: number }; // débloque un choix bonus de compétence
requiresUpgrade?: string; // débloque un choix bonus via Atelier de la Loge (Chantier 08)
risk?: {
  chance: number; // 0..1 (ex. 0.70)
  trustBonus?: number; // ex. +0.08 par point de confiance
  failMoney?: number;
  failReputation: number;
  failResult: string;
  failCascade?: string;
};
```

### 2. Règles d'exécution (`src/core/ChoiceRules.ts` + `src/systems/QuestSystem.ts` + `src/ui/SheetView.ts`)
- Créer un module pur `src/core/ChoiceRules.ts` (garde `QuestSystem.ts ≤ 700` lignes) :
  - `isChoiceUnlocked(choice, gm)`: vérifie `requiresSkill` et `requiresUpgrade`.
  - `effectiveRiskChance(risk, trust, skillLevel)`: calcule la probabilité finale clampée `[0.1, 0.95]`.
  - `resolveChoiceOutcome(choice, trust, skillLevel, rng)`: retourne le delta final `(money, reputation, result, cascadeId, failed)` en gérant le jet `risk` le cas échéant.
- Dans `QuestSystem.resolveChoice` :
  - utiliser `choice.next ?? p.data.next` pour enchaîner les arcs à embranchements ;
  - programmer `outcome.cascadeId ?? choice.cascade` dans `followupsNextDay` si défini.
- Dans `SheetView.renderChoices` :
  - afficher les choix bonus débloqués avec badge doré (`🔧 Bricoleur niv. 2` / `🗝️ Passe-partout`), et griser discrètement les choix verrouillés en montrant le prérequis (incite à progresser) ;
  - afficher clairement les probabilités sur les choix `risk` (`🎲 75 % succès : +5 rép. / échec : -4 rép.`).

### 3. Refonte équilibrage du catalogue existant
- **Éliminer les 73 choix strictement dominants** dans `public/data/quests/part-*.json` et `pool_quests_a/b.json` :
  - Règle d'or : entre 2 choix standards (hors choix bonus `requiresSkill`/`requiresUpgrade`), **aucun choix ne doit avoir à la fois `money >=`, `reputation >=` et `hours <=` avec au moins une inégalité stricte**.
  - Renseigner explicitement `choice.hours` sur les choix pour créer des arbitrages clairs (ex. `0h` délégué/payant vs `1h` standard vs `2h` médiation rentable).
- **Corriger `telescope`** (actuellement 1 seul choix) : lui donner 3 choix cohérents ou la basculer proprement en déclencheur pur d'enquête (`mystery: true`).
- **Ajouter 25+ `cascade`** sur les solutions rapides/bâclées/gratuites (ex. colmatage ruban adhésif → fuite aggravée J+1 ; ignorer un bruit → plainte de tout l'étage J+1).
- **Introduire des embranchements (`choice.next`)** sur au moins 4 arcs existants (une voie conciliation vs une voie conflictuelle) et **12–15 choix `risk`** + **15+ choix bonus `requiresSkill`/`requiresUpgrade`**.

### 4. Verrouillage automatique (`tests/QuestSchema.test.ts`)
- Ajouter un test automatisé de **non-dominance stricte** vérifiant que sur tout le catalogue (hors choix bonus conditionnels), aucun choix standard ne domine strictement un autre choix de la même quête.

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/ChoiceRules.test.ts` (`requiresSkill`/`requiresUpgrade`, `risk`, `choice.next`, `choice.cascade`) et activer le test de non-dominance stricte dans `tests/QuestSchema.test.ts` (doit échouer sur les 73 quêtes existantes).
   ```bash
   npx vitest run tests/ChoiceRules.test.ts tests/QuestSchema.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter `ChoiceRules.ts`, le branchement `QuestSystem`/`SheetView`, corriger `telescope` et rééquilibrer les 73 quêtes + cascades/embranchements jusqu’au vert.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau `tests/ChoiceRules.test.ts` : test déblocage `requiresSkill`/`requiresUpgrade`, calcul et résolution `risk` (succès & échec + `failCascade`), embranchement `choice.next`, et `choice.cascade` vers `followupsNextDay`.
- `tests/QuestSchema.test.ts` : passe avec **0 choix dominant** et **0 quête non-mystère à moins de 2 choix**.
- `npm run typecheck && npm test && npm run build` 100 % verts.
