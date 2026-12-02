# Chantier 17 — Alliances marquantes & Conflits internes visibles (Mobile)

**Propositions retenues (15/20) :** `2.1, 2.3, 2.4, 2.6, 2.7, 2.8, 2.10, 2.11, 2.12, 2.13, 2.14, 2.15, 2.16, 2.19, 2.20`.
*(Écartées car inadaptées au mobile ou redondantes : 2.2 hover souris, 2.5 post-it illisible, 2.9 frise texte superflue, 2.17 quêtes miroir lourdes, 2.18 représailles hors contrôle.)*

## Objectif ludique
Faire sortir les alliances et rivalités des coulisses pour en faire une **mécanique centrale, lisible en 1 regard sur mobile**, qui pèse concrètement sur l'agenda, les votes du conseil et la survie des locataires.

## Spécification technique

### 1. Visibilité 3D & Overlay tactile (`src/ui/RelationOverlay.ts` + `src/world/Apartment.ts`)
- **Bouton toggle « Calque Relations » (`2.1`)** : 1 bouton œil discret sur le HUD qui superpose en SVG (calque léger aligné sur les positions projetées des appartements, 0 coût WebGL) des **arcs dorés** entre alliés (`alliance >= 1`) et des **traits rouges pointillés** entre rivaux (`alliance <= -1`). Un second tap le referme.
- **Mise en scène des conflits en cours (`2.3`)** : lorsqu'une dispute active implique 2 appartements (`involves`), afficher une courte animation d'ondes/vibrations entre les deux fenêtres concernées sur le calque UI.
- **Visites d'alliés le soir (`2.4`)** : si deux voisins ont `alliance >= 2` et sont présents le soir, afficher occasionnellement une icône conviviale (2 silhouettes / verre) dans la fenêtre éclairée de l'un d'eux.

### 2. Lisibilité dans la Loge & au Conseil (`src/ui/LodgeView.ts`, `src/ui/SheetView.ts`, `src/systems/CouncilSystem.ts`)
- **Clans visibles dans Immeuble (`2.6`) + Alerte Guerre froide (`2.10`)** :
  - En haut de `#im-apts`, afficher une pilule résumant le plus grand bloc actuel (*« Bloc soudé : 3 voisins (+12 % vote) »*).
  - Sur la ligne d'un appartement, afficher un badge rouge `⚔ Conflit` si le voisin a `>= 2` rivaux ou risque l'exclusion au prochain conseil.
- **Étiquette de relation sur la fiche (`2.7`)** : dans `SheetView`, quand une quête implique 2 voisins, afficher `Relation : Rivaux (-2)` ou `Amis (+2) — tension inhabituelle`.
- **Vote du conseil incarné par les résidents (`2.8`)** : dans l'onglet Conseil, sous la barre de chances d'adoption (Plan 11), afficher la **rangée des portraits des résidents présents** avec leur pastille de vote prévue (`✓ Pour`, `✕ Contre`, `? Indécis`) calculée par une règle pure `CouncilRules.residentVoteStance(res, proposal, trust, blocIds)` (les alliés du sponsor ou du plus grand bloc votent en bloc !).

### 3. Mécaniques fortes d'alliances & d'escalade (`src/systems/AllianceSystem.ts`, `src/core/AllianceRules.ts`)
Extraire les nouvelles règles pures dans `src/core/AllianceRules.ts` :
- **Entraide vacances entre alliés (`2.11`)** : dans `OccupancySystem`, si un résident qui part en vacances a un allié `>= 2` présent, cet allié s'occupe des plantes/courrier → pas de quête corvée générée + toast positif (*« Roger arrose les plantes de Mme Dubois »*).
- **Bonus « Palier soudé » (`2.12`)** : deux voisins du même étage avec `alliance >= 2` donnent `+1 F` sur leurs tâches et `+3` moral/nuit.
- **Pétition de bloc (`2.13`)** : si un bloc de `>= 3` alliés a une confiance moyenne `< 0`, ils déposent une pétition collective (quête d'immeuble prioritaire exigeant une règle ou une réparation sous 2 jours, sinon `-6 rép.`).
- **Effet domino confiance (`2.14`)** : une action très positive/négative (`|rep| >= 5`) sur un résident répercute `±2` moral/amitié sur ses alliés `>= 2`.
- **Parrainage au Casting (`2.15`)** : si un locataire a `trust >= 2`, 1 des 2 dossiers du Casting (Plan 07) peut être marqué *« Recommandé par {nom} (allié dès J1) »*.
- **Escalade de conflit en 3 stades (`2.16`)** : suivre `conflictStage` (`1: Agacement` → `2: Guerre froide` avec `-4` moral/nuit aux deux rivaux → `3: Crise ouverte` déclenchant motion d'exclusion ou départ) dérivé du score `alliance <= -1 / -2 / -3`.
- **Action proactive « Médiation sur le palier » (`2.19`)** : ajoutée au panel d'actions proactives (Plan 05, `2h`, `0 F`) lorsqu'une *Guerre froide* existe — remonte leur lien de `+2`.
- **Bonus « Réconciliation historique » (`2.20`)** : si une paire passe de `alliance <= -2` à `>= 1` (via médiation ou quête), déclencher une célébration (`+6 rép.`, `+8 F` cagnotte, `+15` moral à tout l'étage).

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/AllianceMechanics.test.ts` (`residentVoteStance`, entraide vacances, Palier soudé, pétition de bloc, escalade 3 stades, médiation, Réconciliation) + test calque SVG dans `UiCore.test.ts`, et vérifier l’échec.
   ```bash
   npx vitest run tests/AllianceMechanics.test.ts tests/UiCore.test.ts tests/CouncilSystem.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter `AllianceRules.ts`, `RelationOverlay.ts`, les branchements dans `AllianceSystem`/`OccupancySystem`/`CouncilSystem` et l’UI Conseil/Immeuble.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau `tests/AllianceMechanics.test.ts` :
  - `residentVoteStance` aligne le bloc d'alliés au conseil ;
  - entraide vacances supprime la quête plantes quand un allié `>= 2` est présent ;
  - bonus *Palier soudé*, pétition de bloc (3 alliés mécontents), effet domino, escalade 3 stades, médiation proactive et *Réconciliation historique*.
- `tests/UiCore.test.ts` : toggle du calque SVG Relations (`#btn-rel-overlay`).
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
