# Plans d'amélioration gameplay — Le Concierge

Ce dossier rassemble **6 chantiers autonomes** prêts à être implémentés indépendamment par une IA ou un développeur (1 chantier = 1 PR / commit propre).

## Règles projet impératives (à vérifier sur chaque chantier)
- **Limite stricte de taille** (`tests/FileSize.test.ts`) : tout fichier `.ts`, `.css`, `.md`, `.json`, `.html`, `.yml` doit faire **≤ 700 lignes**. Attention : `src/main.ts` (~692 l.), `src/core/GameRules.ts` (~694 l.) et `src/systems/QuestSystem.ts` (~687 l.) sont proches du plafond — placer toute nouvelle logique pure dans un module dédié (`src/core/BalanceRules.ts` ou un nouveau `*Rules.ts` / `*System.ts`).
- **Catalogue quêtes** (`tests/QuestSchema.test.ts`) : `public/data/quests/part-*.json` est testé sur un total fixe de 162 quêtes ; les ajouts d'immeuble vont dans `public/data/concierge_quests.json` (ou nouveau JSON dédié).
- **Rétrocompatibilité sauvegarde** : toute nouvelle donnée persistée dans `SaveData` (`src/core/types.ts` + `src/core/SaveSystem.ts`) doit être optionnelle avec valeur par défaut au chargement.
- **Protocole TDD obligatoire (Rouge → Vert → Refactor)** sur **chaque** chantier :
  1. **Rouge** : écrire d'abord les tests unitaires/intégration du chantier (nouveau fichier `tests/<Sujet>.test.ts` ou ajout dans les suites ciblées) et exécuter `npx vitest run <fichiers>` pour confirmer qu'ils échouent pour la bonne raison.
  2. **Vert** : implémenter le code minimal (règles pures puis intégration systèmes/UI/données) jusqu'à faire passer ces tests au vert.
  3. **Refactor** : nettoyer/extraire pour respecter `≤ 700` lignes par fichier, puis valider la suite complète :
  ```bash
  npm run typecheck && npm test && npm run build
  ```

## Ordre d'exécution recommandé

| Priorité | Fichier | Objectif principal |
|---|---|---|
| 1 | [03-rythme-et-echeances.md](./03-rythme-et-echeances.md) | Vitesse ×1/×2, bouton *Passer la nuit*, pause en lecture, échéances lisibles en heures in-game |
| 2 | [02-tactique-agenda.md](./02-tactique-agenda.md) | Synergies d'étage, *Double des clés* (confiance ≥ 2), *Heures sup* avec fatigue le lendemain |
| 3 | [01-dilemmes-diplomatiques.md](./01-dilemmes-diplomatiques.md) | Effets relationnels asymétriques par voisin + pastilles d'impact visibles dans `SheetView` |
| 4 | [04-evenements-annonces.md](./04-evenements-annonces.md) | Événements d'immeuble annoncés à J+2 (inspection, orage, VIP, coupure d'eau) |
| 5 | [05-actions-proactives-et-competences.md](./05-actions-proactives-et-competences.md) | 3 actions proactives planifiables + compétences Niv. 2/3 réellement actives |
| 6 | [06-facade-3d-reactive.md](./06-facade-3d-reactive.md) | Indicateurs de tâche en cours sur façade 3D, états visuels d'alerte, camionnette spécialiste |
| 7 | [07-casting-et-tirage-aleatoire.md](./07-casting-et-tirage-aleatoire.md) | Tirage aléatoire des résidents/emplacements au départ + choix parmi 2 candidats à l'emménagement |
| 8 | [08-atelier-de-la-loge.md](./08-atelier-de-la-loge.md) | 8 équipements permanents achetables pour la loge (builds & objectifs à court terme) |
| 9 | [09-titres-et-scenarios.md](./09-titres-et-scenarios.md) | Titres de prestige, victoire Niv. 5 / Sans Fin, Hall of Fame & 4 scénarios d'immeubles |
| 10 | [10-ui-shell-hud-et-fiche.md](./10-ui-shell-hud-et-fiche.md) | Panneau loge centré hauteur fixe + onglets en bas avec badges, HUD enrichi, fiche compacte mobile |
| 11 | [11-ui-onglets-loge.md](./11-ui-onglets-loge.md) | Refonte des 5 onglets (Agenda, Immeuble, Standard, Conseil, Indices) : indicateurs clés & zéro doublon |
| 12 | [12-quetes-moteur-dynamique.md](./12-quetes-moteur-dynamique.md) | Moteur d'interpolation `{caller}/{target}`, `involvesQuery`, `QuestFilter`, assainissement & script d'audit |
| 13 | [13-quetes-choix-cascades-et-arcs.md](./13-quetes-choix-cascades-et-arcs.md) | Fin des 73 choix dominants, 25+ cascades, embranchements d'arcs, choix à risque & bonus de build |
| 14 | [14-quetes-vivier-contextuelles.md](./14-quetes-vivier-contextuelles.md) | Équité pool (+60 quêtes & arcs), quêtes profil/météo/phase/niveau, spécialistes & 24 quêtes immeuble |
| 15 | [15-enquetes-dynamiques-et-fil-rouge.md](./15-enquetes-dynamiques-et-fil-rouge.md) | 10 affaires dynamiques basées sur la géographie réelle, 20+ mini-quêtes Enquête & Grande Enquête Finale |
| 16 | [16-dynamisme-et-vie-en-direct.md](./16-dynamisme-et-vie-en-direct.md) | Avance rapide `⏭`, micro-événements gros-pouce, déplacement du concierge & vie autonome 3D |
| 17 | [17-alliances-et-conflits-visibles.md](./17-alliances-et-conflits-visibles.md) | Calque Relations SVG, vote du conseil incarné par les voisins, entraide, pétitions & médiation |
| 18 | [18-standing-et-deterioration-visibles.md](./18-standing-et-deterioration-visibles.md) | Indice Standing 5 paliers, Arrêté d'insalubrité / Prix façade & transformations 3D portrait Art Déco |




