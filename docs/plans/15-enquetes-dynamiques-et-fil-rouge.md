# Chantier 15 — Enquêtes 100 % dynamiques (10 affaires), XP Enquêteur & Grande Enquête Finale

**Propositions couvertes :** #25 à #30.

## Objectif ludique
Faire de la branche **Enquêteur** un pilier ludique aussi riche que le bricolage et la médiation, avec des enquêtes réellement déductives qui exploitent les résidents *et* la géographie aléatoire de chaque partie, jusqu'à un vrai dénouement final.

## Constat actuel
- `public/data/cases.json` ne contient que **2 affaires** (`colis_vole`, `telescope_sabote`) avec 3 suspects figés.
- Seules **6 quêtes** donnent de l'XP `enquete` (contre `134` bricolage et `70` médiation).
- Les indices collectés dans `#pane-clues` n'aboutissent à aucun dénouement final.

## Spécification technique

### 1. Moteur d'enquêtes dynamiques (`src/core/CaseGenerator.ts` + `src/systems/InvestigationController.ts`)
- Faire évoluer `CaseData` (`src/core/types.ts`) pour supporter un mode dynamique (`dynamic: true`) tout en restant rétrocompatible avec les affaires statiques :
  - À l'ouverture d'un mystère (`InvestigationController.begin`), `CaseGenerator.buildCase(template, building, gm, rng)` :
    1. Sélectionne **1 coupable** et **2 innocents** parmi les résidents *réellement présents* dans l'immeuble (excluant la victime si besoin ; si < 3 résidents présents au Niv. 1, complète avec 1 suspect extérieur plausible ex. *« Le livreur du matin »*).
    2. Génère **3 indices déductifs** basés sur les propriétés réelles du coupable dans *cette* partie :
       - **Indice géographique** : étage réel (`{culpritFloor}`), même palier que la victime, ou voisin du dessus/dessous ;
       - **Indice comportemental** : rythme réel (`schedule`: noctambule / présent la journée / rentre le soir) ou profession (`occupation.title`) ;
       - **Indice matériel/alibi** : innocente explicitement l'un des 2 autres suspects (ex. *« {innocent1} avait un alibi confirmé au moment des faits »*).
    3. Interpole les textes d'indices et le briefing sans aucun nom figé.

### 2. Extension à 10 affaires variées (`public/data/cases.json`)
Enrichir `cases.json` de 2 à **10 templates dynamiques** (fichier ≤ 450 lignes) :
1. `colis_vole` (Colis éventré dans le hall)
2. `telescope_sabote` (Objet précieux saboté)
3. `compteur_trafique` (Compteur électrique trafiqué en cave)
4. `graffiti_escalier` (Inscription mystérieuse dans la cage d'escalier)
5. `cle_velo` (Clé du local vélos disparue)
6. `lettre_syndic` (Lettre anonyme diffamatoire envoyée au syndic)
7. `plantes_fanees` (Plantes du palier arrosées à l'eau de Javel)
8. `alarme_nuit` (Alarme incendie déclenchée à 3h du matin)
9. `fuite_vanne` (Vanne d'eau fermée volontairement avant un dîner)
10. `registre_disparu` (Disparition du registre de la loge)

### 3. 20+ mini-quêtes `xpTrack: "enquete"` (`public/data/enquete_quests.json`)
- Créer 20 à 24 quêtes courtes (`1h–2h`, hors mystères complets) qui alimentent la piste XP **Enquêteur** :
  - recouper deux témoignages, identifier le propriétaire d'un objet trouvé, vérifier qui laisse les poubelles hors bac, tracer une fuite d'odeur entre étages, enquêter sur un démarcheur, etc.
  - Toutes en `residentId: "*"` ou `areaId` + `involvesQuery`, sans choix dominant.

### 4. Récompenses durables & Grande Enquête Finale (#29, #30)
- **Récompense d'étage (#29)** : résoudre une enquête réussie accorde en plus `+1` confiance à **tous les résidents présents sur l'étage** de la victime (toast explicite).
- **Grande Enquête Finale (#30)** :
  - Une fois **5 indices globaux** réunis dans `gm.clues` (`#pane-clues`), débloquer un bouton doré **« Résoudre le Mystère des Lilas »** qui lance une affaire finale en 4 indices / 4 suspects tirés de la partie (`case_finale_lilas`).
  - Succès : récompense majeure (`+25 F`, `+12 rép.`, titre/trophée *« Maître Détective des Lilas »* persisté dans `gm.finalMysterySolved` et valorisé dans le Bilan de Prestige du Chantier 09).

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Créer `tests/CaseGenerator.test.ts` (3 suspects présents, indices déductifs alignés sur étage/horaire réel, 10 affaires, 20+ mini-quêtes Enquête, Grande Enquête Finale à 5 indices) et vérifier l’échec initial.
   ```bash
   npx vitest run tests/CaseGenerator.test.ts tests/Investigation.test.ts tests/QuestSchema.test.ts
   ```
2. **Vert (implémentation minimale)** : Implémenter `src/core/CaseGenerator.ts`, étendre `cases.json`, créer `enquete_quests.json` et brancher `InvestigationController` + `#pane-clues`.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- Nouveau `tests/CaseGenerator.test.ts` :
  - génère 3 suspects présents dans la partie (et gère le cas Niv. 1 à 2 résidents) ;
  - les indices déductifs correspondent exactement aux attributs réels (étage/horaire) du coupable tiré ;
  - validation des 10 affaires dans `public/data/cases.json` et des 20+ quêtes dans `public/data/enquete_quests.json` ;
  - déblocage de la Grande Enquête Finale dès 5 indices globaux et bonus de confiance d'étage.
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes).
