# Chantier 08 — L'Atelier de la Loge (Équipements permanents)

## Objectif ludique
Créer des **objectifs d'achat concrets à court et moyen terme** qui donnent une vraie sensation de montée en puissance et permettent au joueur de personnaliser sa stratégie (temps, argent, spécialistes, diplomatie).

## Constat actuel
- L'argent ne sert qu'à payer les choix de doléances, les spécialistes et les propositions du conseil syndical (tous les 3 jours).
- Il n'existe aucun équipement permanent achetable librement entre deux conseils pour optimiser le quotidien du concierge.

## Spécification technique

### 1. Catalogue d'équipements (`public/data/lodge_upgrades.json`)
Créer un fichier JSON contenant **8 équipements Art Déco** déblocables selon le niveau de l'immeuble :

| ID | Nom | Niv. min | Coût | Effet gameplay permanent |
|---|---|---|---|---|
| `espresso` | Machine à espresso Art Déco | 1 | `22 F` | `+1h` permanente sur le créneau **Matin** (`5h` au lieu de `4h`) |
| `passe_partout` | Trousseau passe-partout | 1 | `18 F` | Accès aux appartements absents dès `trust >= 1` (et `+1 F` sur les indemnités de tâche) |
| `chariot_pro` | Chariot d'entretien pro | 1 | `24 F` | Toutes les tâches d'entretien (`maintenance`) coûtent `-1h` (min `1h`) et restaurent `+5` condition bonus |
| `standard_laiton` | Standard en laiton | 2 | `30 F` | Spécialistes `-20 %` sur tous les tarifs et délai réduit de `1j` (min `1j`) |
| `boites_blindees` | Boîtes aux lettres sécurisées | 2 | `26 F` | Supprime les vols de colis et rapporte `+2 F/j` de frais de gardiennage |
| `caisse_outils` | Mallette d'atelier complète | 2 | `28 F` | Divise par 2 la probabilité de récidive sur le bricolage maison (`selfDone`) |
| `registre_cuir` | Registre de loge en cuir | 3 | `35 F` | Débloque la **Prime d'enchaînement** : dès 3 tâches résolues dans la même journée, `+4 F` et `+1 rép.` supplémentaires |
| `salon_the` | Samovar & salon d'accueil | 3 | `40 F` | `+10 %` de chance d'adoption sur tous les votes du conseil syndical et `+1` confiance de départ pour tout nouveau locataire |

### 2. Règles & Persistance (`src/core/LodgeUpgrades.ts`, `src/core/GameManager.ts`, `src/core/SaveSystem.ts`)
- Ajouter `lodgeUpgrades: string[]` dans `GameManager` et `SaveData` (défaut `[]` au chargement).
- Créer un helper pur `src/core/LodgeUpgrades.ts` exposant :
  - `hasUpgrade(owned, id)`,
  - `morningBonusHours(owned)` → `1` si `espresso`,
  - `specialistDiscountFactor(owned)` → `0.8` si `standard_laiton`,
  - `specialistDelayBonus(owned)` → `-1` si `standard_laiton`,
  - `relapseMultiplier(owned)` → `0.5` si `caisse_outils`,
  - `dailyPassiveIncome(owned)` → `+2` si `boites_blindees`,
  - `councilVoteBonus(owned)` → `+0.10` si `salon_the`,
  - `canBuy(upgrade, money, buildingLevel, owned)`.
- Brancher ces helpers dans `GameRules`/`BalanceRules`, `ScheduleSystem`, `SpecialistSystem`, `EconomySystem`, `CommonAreaSystem`, `CouncilSystem` (appels 1 ligne chacun pour préserver la limite 700 lignes).

### 3. Interface (`src/ui/LodgeView.ts` + `src/style.css`)
- Ajouter une section compacte **« Équipement de la loge »** dans l'onglet **Immeuble** (grille 2 colonnes de cartes avec icône, effet résumé, prix, état *Installé ✓* ou bouton *Acheter*).
- Toast + son `sfx.win()` + entrée `lodge_upgrade_bought` dans le log équilibrage à l'achat.

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/LodgeUpgrades.test.ts` (schéma `lodge_upgrades.json`, conditions d’achat, effets `espresso`/`standard_laiton`/`boites_blindees`/`caisse_outils`, sauvegarde) et vérifier l’échec initial.
   ```bash
   npx vitest run tests/LodgeUpgrades.test.ts tests/SaveSystem.test.ts
   ```
2. **Vert (implémentation minimale)** : Créer `public/data/lodge_upgrades.json`, `src/core/LodgeUpgrades.ts`, les branchements 1 ligne dans les systèmes et la grille d’achat dans `LodgeView`.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau fichier `tests/LodgeUpgrades.test.ts` :
  - validation du schéma `public/data/lodge_upgrades.json` ;
  - achat impossible si fonds insuffisants, niveau trop bas ou déjà acheté ;
  - vérification de l'impact réel de `espresso` (`+1h` Matin), `standard_laiton` (`-20 %` & `-1j`), `boites_blindees` (`+2 F/j`), `caisse_outils` (`×0.5` récidive) ;
  - persistance `SaveSystem`.
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
