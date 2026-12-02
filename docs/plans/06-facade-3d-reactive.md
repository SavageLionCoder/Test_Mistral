# Chantier 06 — Façade 3D réactive & Game Feel tangible

## Objectif ludique
Reconnecter les systèmes de gestion au **diorama 3D Art Déco** pour que chaque décision, intervention et dégradation se *voie* directement sur l'immeuble sans devoir ouvrir un panneau.

## Constat actuel
- Les bulles planifiées se réduisent déjà sur la façade (`planned` badge), mais une tâche *en cours d'exécution* sur le créneau actuel ne montre pas de progression, les conflits et salissures ne se reflètent pas visuellement, et l'arrivée d'un spécialiste reste purement textuelle.

## Spécification technique

### 1. Indicateur de tâche en cours sur la façade (`src/ui/UI.ts`, `src/systems/ScheduleSystem.ts`, `src/style.css`)
- Lorsque `ScheduleSystem` a une entrée active (`day === gm.day` et `slot === nowSlot`), calculer sa progression `0..1` entre l'heure de début et `resolveAtHour` (ou fin du créneau).
- Sur la bulle réduite (appartement ou zone commune), passer en état CSS `.in-progress` : icône outil animée + anneau/barre de progression circulaire ou linéaire.
- À la résolution automatique (`resolveEntry`), déclencher un feedback localisé à l'écran (flottant `+X F / +Y rép.` ancré sur la position projetée de l'appartement/zone + flash doré court).

### 2. États visuels sur l'immeuble 3D (`src/world/Apartment.ts`, `src/world/BuildingEvolution.ts`, `src/world/WorldScene.ts`)
- **Conflit actif (`q.involves`)** : faire pulser légèrement l'intensité lumineuse de la fenêtre concernée (sans éblouir) tant que la dispute est non résolue.
- **Dégradation des parties communes** : lorsque la moyenne de `gm.commonAreas` passe sous `45`, réduire légèrement la luminosité chaude du hall/escaliers dans `BuildingEvolution` et afficher une légère teinte poussiéreuse ; retour à l'éclat doré dès `>= 75`.
- **Adoption d'un travail au conseil syndical** : déclencher un court cadrage caméra (`CameraController`) + flash festif doré sur l'élément amélioré (`toit`, `escalier`, `eclairage`, `cour`).

### 3. Arrivée physique du spécialiste (`src/world/DioramaStreet.ts`, `src/systems/SpecialistSystem.ts`)
- Ajouter une méthode `DioramaStreet.setSpecialistParked(kind: SpecialistKind | null)` affichant une petite camionnette Art Déco stylisée (primitives Three.js légères, < 25 meshes, code couleur par métier : bleu plombier, jaune électricien, cuivre serrurier, vert nettoyage) garée devant la façade pendant la journée d'arrivée d'un spécialiste.
- Synchroniser dans `SpecialistSystem.onNewDay()` / `main.ts` à chaque changement de jour ou fin d'intervention.

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Ajouter les tests de `.in-progress` sur bulle active (`tests/UiCore.test.ts`), `DioramaStreet.setSpecialistParked` et réactions de propreté 3D (`tests/World.test.ts`) et vérifier l’échec initial.
   ```bash
   npx vitest run tests/World.test.ts tests/UiCore.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter la barre d’avancement sur bulle, les états visuels `Apartment`/`BuildingEvolution` et la camionnette dans `DioramaStreet`.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- `tests/World.test.ts` :
  - vérifier `DioramaStreet.setSpecialistParked('plombier')` (affiche le groupe) puis `null` (masque sans fuite mémoire) ;
  - vérifier la réaction visuelle sur état dégradé vs propre des parties communes.
- `tests/UiCore.test.ts` : vérifier la classe `.in-progress` et la barre de progression sur une bulle en cours d'exécution.
- Maintenir des performances 60 FPS mobile (aucune allocation Three.js par frame dans `update()`).
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
