# Chantier 10 — Refonte UI : Shell de la Loge (centré, hauteur fixe, onglets en bas), HUD & Fiche de quête

## Objectif ludique & ergonomique
Rendre la navigation tactile naturelle (pouce en bas d'écran), stabiliser visuellement le panneau de la loge (aucun saut de hauteur d'un onglet à l'autre), enrichir le HUD d'indicateurs de décision immédiats et rendre chaque fiche de quête lisible **sans scroller** sur mobile.

*(Note : ne PAS ajouter de compteur d'heures libres dans le HUD — volontairement écarté.)*

## Spécification technique

### 1. Panneau `#lodge` centré verticalement, hauteur fixe & barre `#lodge-tabs` en bas (#1, #2)
- **HTML (`src/ui/templates.ts`)** :
  - Déplacer `#lodge-tabs` **après** les 5 `.lodge-pane` (en pied du conteneur `#lodge`), et envelopper les 5 `.lodge-pane` dans un conteneur `<div class="lodge-content">` scrollable.
  - Dans chaque `.ltab`, ajouter un libellé court (`<span class="ltab-lbl">Agenda</span>`, `Standard`, `Conseil`, `Immeuble`, `Indices`) sous l'icône SVG, ainsi qu'un micro-badge `<span class="ltab-badge hidden"></span>`.
- **CSS (`src/style.css`)** :
  - Transformer `#lodge.lodge-sheet` en modale **centrée verticalement et horizontalement** avec une **hauteur fixe** :
    - `position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);`
    - `height: min(82dvh, 640px); width: min(94vw, 480px);` (avec `border-radius: 18px`, `display: flex; flex-direction: column; overflow: hidden;`).
  - `.lodge-content { flex: 1 1 auto; min-height: 0; overflow-y: auto; }` : seul l'intérieur défile ; le panneau ne change jamais de hauteur quand on change d'onglet.
  - `#lodge-tabs` : fixé en bas du flex (`flex: 0 0 auto; border-top: 1px solid ...`), 5 boutons égaux en colonne (icône + libellé `10px`), position `relative` pour ancrer `.ltab-badge` en haut à droite de chaque icône.
- **Logique badges (`src/ui/LodgeView.ts`, `src/ui/UI.ts`)** :
  - Alimenter chaque `.ltab-badge` avec les compteurs réels :
    - `agenda` : `•` si contrat à choisir ou tâche en retard ;
    - `phone` : nombre d'appels non planifiés ;
    - `council` : `!` (rouge/or) quand la réunion du conseil est ouverte (`meetingActive`) ;
    - `immeuble` : nombre de dossiers candidats en attente (Chantier 07) ou `•` si un passage de niveau est imminent ;
    - `clues` : nombre de mystères en attente.

### 2. Indicateurs HUD & Hiérarchie du bouton Concierge (#3, #4, #20)
- **Flux net quotidien sur `#g-money` (#3)** (`src/ui/UI.ts`, `src/core/GameRules.ts`) :
  - Afficher dans `.trend` de `#g-money` le flux net journalier prévu (`+4/j` en vert, `-2/j` en rouge) calculé à partir des loyers actifs − charges quotidiennes − remboursement crédit éventuel.
- **Repère de seuil prochain niveau sur `#g-rep` (#4)** (`src/ui/UI.ts`, `src/style.css`) :
  - Afficher la cible du prochain niveau dans le libellé ou un repère visuel vertical `.gauge-threshold` sur la barre `#g-rep` (ex. `40 / 45` au Niv. 1, masqué au Niv. max).
- **Bouton `#btn-concierge` codé par priorité + mini-résumé `#lobby` (#20)** (`src/ui/UI.ts`, `src/ui/templates.ts`, `src/style.css`) :
  - Remplacer le simple `!` de `#concierge-badge` par une pastille typée par priorité décroissante :
    - classe `.prio-urgent` (rouge) : conseil ouvert ou urgence non planifiée ;
    - classe `.prio-action` (or) : contrat à choisir ou dossier candidat ;
    - classe `.prio-info` (bleu) : appels/tâches en attente (affiche le chiffre).
  - Dans `#lobby`, afficher un mini-compteur discret `En attente : X · Planifiées : Y` lorsque au moins une quête est active.

### 3. Fiche de quête `#sheet` compactée mobile-first (#14)
- **HTML / JS / CSS (`src/ui/templates.ts`, `src/ui/SheetView.ts`, `src/style.css`)** :
  - Compacter le bloc `.who` en **2 lignes max** : portrait réduit (`48×48`), nom + appartement sur ligne 1, et **3 micro-chips** (`Conf. +1`, `Moral 72`, `Amitié 65`) sur ligne 2.
  - Rendre `#sh-life` et `#sh-lore` **repliés par défaut** derrière un discret bouton/lien `ⓘ Profil` (dépliable au tap) pour que `#sh-title`, `#sh-desc`, `#sh-choices` et `#sh-plan-actions` tiennent **au-dessus de la ligne de flottaison mobile sans scroller**.

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Mettre à jour/ajouter les assertions TDD dans `UiLodge.test.ts` (`#lodge-tabs` en bas + libellés + badges), `UiCore.test.ts` (flux net `#g-money`, seuil `#g-rep`, classes `.prio-*`) et `UiSheet.test.ts` (profil replié par défaut) et vérifier qu’elles échouent.
   ```bash
   npx vitest run tests/UiLodge.test.ts tests/UiCore.test.ts tests/UiSheet.test.ts tests/DesignResponsive.test.ts
   ```
2. **Vert (implémentation minimale)** : Adapter `templates.ts`, `style.css`, `LodgeView.ts`, `UI.ts` et `SheetView.ts` jusqu’à ce que toutes les assertions passent.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- `tests/UiLodge.test.ts` :
  - `#lodge-tabs` est bien en fin de `#lodge` avec 5 libellés visibles et 5 `.ltab-badge` mis à jour selon l'état ;
  - le panneau conserve une hauteur fixe et un contenu interne scrollable.
- `tests/UiCore.test.ts` :
  - `#g-money .trend` affiche le flux net `+X/j` / `-X/j` ;
  - `#g-rep` expose le repère de seuil du prochain niveau ;
  - `#concierge-badge` applique `.prio-urgent` / `.prio-action` / `.prio-info`.
- `tests/UiSheet.test.ts` :
  - le profil/lore est replié par défaut et se déplie au clic sur le bouton `Profil`.
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes) et `tests/DesignResponsive.test.ts`.
