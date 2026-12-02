# Chantier 05 — Actions proactives du concierge & Compétences actives

## Objectif ludique
Donner au joueur une **initiative stratégique** entre les doléances (ne plus subir passivement le rythme des spawns) et rendre les niveaux de compétences (`bricolage`, `mediation`, `enquete`) immédiatement ressentis dans le gameplay.

## Spécification technique

### 1. Trois actions proactives planifiables (`src/core/ProactiveActions.ts` + `src/systems/ScheduleSystem.ts`)
Créer un catalogue de 3 actions initiables par le joueur (max 1 action proactive planifiée à la fois) via un encart dédié dans l'onglet **Immeuble** ou **Agenda** (`src/ui/LodgeView.ts`) :

| ID | Libellé | Coût | Durée | Effet à l'exécution |
|---|---|---|---|---|
| `proactive_cafe` | Café avec un voisin | `-2 F` | `1h` | `+1 trust`, `+10 morale`, révèle un indice d'enquête (si mystère actif) ou signale si le voisin risque de partir |
| `proactive_inspect` | Inspection préventive d'une zone | `0 F` | `1h` | `+15` condition sur la zone la plus basse + réduit de 50 % le risque de panne technique le lendemain (`gm.preventiveShieldDay`) |
| `proactive_devis` | Négocier un devis artisan | `0 F` | `1h` | Pose un bon `gm.specialistDiscountUntilDay = gm.day + 3` donnant **-30 %** sur le prochain appel spécialiste |

- Ces actions utilisent le système d'agenda existant (`ScheduledEntry` avec `questId: 'proactive_...'`) pour partager le même budget d'heures et créer un vrai arbitrage : *« Est-ce que j'utilise cette heure libre pour prévenir une panne ou préparer un devis ? »*

### 2. Paliers de compétences actifs (`public/data/skills.json`, `src/core/GameRules.ts`, `src/systems/QuestSystem.ts`, `src/systems/InvestigationController.ts`)
Relier chaque palier de `skills.json` à un effet mécanique fort et lisible :
- **Bricolage** :
  - Niv. 1 : `-1 F` sur coûts négatifs de bricolage (existant) + récidive `30 %`.
  - Niv. 2 : **-1h** sur toute tâche `bricolage` de `2h+` (min `1h`) + récidive `15 %`.
  - Niv. 3 : **0 % récidive** + 1 dépannage bricolage gratuit par jour (`gm.freeRepairUsedDay`).
- **Médiation** :
  - Niv. 1 : `+1 trust` bonus sur médiations (existant).
  - Niv. 2 : débloque un choix exclusif **« Compromis diplomatique (1h) »** dans `SheetView` sur les disputes (`q.involves`) donnant `+1 trust` aux deux voisins sans coût financier.
  - Niv. 3 : bouton **« Apaiser »** (1×/jour, `0h`) remettant à `0` la criticité d'une doléance urgente.
- **Enquête** :
  - Niv. 1 : `+15 %` conviction (existant).
  - Niv. 2 : **élimine automatiquement 1 faux suspect** dans `InvestigationController.begin()` (avec badge *« Écarté par votre flair »*).
  - Niv. 3 : révèle automatiquement `1` indice gratuit à l'ouverture d'un nouveau mystère.

### 3. Persistance & UI
- Persister `specialistDiscountUntilDay`, `preventiveShieldDay`, `freeRepairUsedDay`, `freeCalmUsedDay` dans `SaveData` (optionnels).
- Afficher les bonus actifs directement dans `SheetView` et `LodgeView` (ex. `-30 % devis négocié`, `-1h Bricoleur niv. 2`).

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/ProactiveAndSkills.test.ts` (3 actions proactives, bon `-30 %`, Bricoleur/Médiateur/Enquêteur niv. 2–3) et vérifier les échecs initiaux.
   ```bash
   npx vitest run tests/ProactiveAndSkills.test.ts tests/Investigation.test.ts tests/UiSheet.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter `src/core/ProactiveActions.ts`, mettre à jour `skills.json`, `QuestSystem`, `InvestigationController`, `SheetView` et `LodgeView`.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau fichier `tests/ProactiveAndSkills.test.ts` :
  - planification et exécution des 3 actions proactives ;
  - réduction `-30 %` spécialiste et consommation du bon ;
  - `-1h` Bricoleur niv. 2, choix compromis Médiateur niv. 2, élimination d'un faux suspect Enquêteur niv. 2.
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
