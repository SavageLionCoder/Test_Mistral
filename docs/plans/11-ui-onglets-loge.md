# Chantier 11 — Refonte UI des onglets de la Loge (Agenda, Immeuble, Standard, Conseil, Indices)

## Objectif ludique & ergonomique
Supprimer toutes les redondances visuelles entre onglets et transformer chaque vue de la loge en **tableau de bord lisible en 2 secondes** orienté vers la décision.

## Spécification technique

### 1. Onglet Agenda (`#agenda` — #6, #7, #11, #13, #15)
- **Réorganisation verticale (#15)** :
  - Placer la grille **Emploi du temps (`#ag-planning`)** en **premier** juste sous l'en-tête.
  - Compacter `#ag-contract` en une **bannière 1 ligne** au-dessus ou juste sous l'en-tête (`Contrat : 2/4 quêtes · J3 · +10 F`, ou bande dorée cliquable `Choisir un contrat (3 offres)`).
- **Pastille « Journée parfaite » (#6)** (`src/ui/LodgeView.ts`, `src/ui/viewModels.ts`) :
  - Afficher une mini-barre de statut en haut de l'Agenda : `Journée parfaite : X/2 tâches · 0 refus (+5 F, +2 rép.)` (passe en vert validé dès `>= 2` sans accroc, ou grisé *« Manquée aujourd'hui »* si un refus/escalade a eu lieu).
- **Avancement en direct sur le créneau actif (#7)** (`src/ui/PlanningView.ts`, `src/style.css`) :
  - Sur la cellule du créneau en cours (`day === vm.day && slot === nowSlot`), afficher une fine barre de progression horaire en bas de cellule et le label `En cours · reste Xh`.
- **Nettoyage (#11, #13)** (`src/ui/templates.ts`, `src/ui/LodgeView.ts`) :
  - Supprimer `#ag-scroll-hint` (*« Faites défiler pour voir toutes les interventions »*).
  - Retirer la répétition de `#ag-day` (`J1`, déjà dans le HUD) et remplacer cette pilule d'en-tête par le statut du jour (ex. `2 planifiées` ou `1 retard`).

### 2. Onglet Immeuble (`#pane-immeuble` — #8, #13, #16, #17)
- **En-tête (#13)** : remplacer `#im-day` (redondant) par le flux net quotidien (`+4 F/j` en vert / `-2 F/j` en rouge).
- **Checklist visuelle de passage de niveau (#17)** (`src/ui/LodgeView.ts`) :
  - Remplacer les textes `#im-level` / `#im-next` par une **checklist 3 lignes cochables** :
    - `[✓/○] Réputation : 40 / 45`
    - `[✓/○] Améliorations votées : 0 / 1`
    - `[✓/○] Propreté immeuble : 72 / 60`
  - Permet de comprendre immédiatement quel critère bloque la montée au niveau suivant.
- **Mini-tableau de bord des 4 zones communes (#8)** (`src/ui/LodgeView.ts`, `src/style.css`) :
  - Afficher une rangée de **4 mini-jauges côte à côte** (`Hall`, `Paliers`, `Cave`, `Toit`) avec code couleur (`>= 70` vert, `40–69` ambre, `< 40` rouge) en haut de la section Entretien.
- **Grille Appartements diagnostic rapide (#16)** (`src/ui/LodgeView.ts`) :
  - Afficher chaque logement débloqué sur **1 ligne compacte alignée** avec 4 repères :
    1. Logement + nom + statut (*Présent / Vacances / Vide*),
    2. Loyer journalier (`+4 F/j` ou badge rouge `Impayé !`),
    3. Confiance (avec icône `🔑` si `trust >= 2`),
    4. Badge d'alerte orange/rouge **uniquement** si `morale < 25` ou `liked < 20` (zéro bruit quand tout va bien).

### 3. Onglet Standard (`#phone` — #9, #10, #18)
- **Suppression des doublons (#9, #10)** (`src/ui/templates.ts`, `src/ui/LodgeView.ts`) :
  - Supprimer la section `#ph-spec-pending` (*Interventions prévues*, déjà affichée dans Agenda `#ag-spec`) et la remplacer par une puce lien `X intervention(s) prévue(s) → voir Agenda` cliquable qui bascule vers l'onglet Agenda.
  - Supprimer la section `#ph-quests` / `#ph-quests-title` (*Doléances à confier à un spécialiste*, désormais gérée directement depuis `SheetView`).
- **Tarifs dynamiques unifiés sur les boutons spécialistes (#18)** (`src/ui/LodgeView.ts`) :
  - Chaque bouton de `#ph-spec` affiche dynamiquement le coût et délai du palier actif (`Plombier · 12 F · J+2`) mis à jour dès qu'on bascule entre Éco / Standard / Urgence.
  - Désactiver les métiers (sauf `nettoyage`) lorsqu'aucune doléance correspondante n'est ouverte, avec sous-libellé discret `Aucune panne`.

### 4. Onglet Conseil (`#council` — #19)
- **Transparence du vote & mise en valeur améliorations (#19)** (`src/ui/LodgeView.ts`, `src/core/CouncilSystem.ts`) :
  - Afficher en haut de la réunion une **barre de chances d'adoption** (`Chances d'adoption : 74 %`) accompagnée du détail compact (`Rép. +20 % · Confiance +12 % · Bloc +6 %`).
  - Ajouter une bordure/pastille dorée distincte (`.cs-row-improvement`) sur les propositions `kind === 'improvement'` (déjà taguées *Compte pour le niv. immeuble*).

### 5. Onglet Indices (`#pane-clues` — #12)
- **Masquer le gros CTA à 0 mystère (#12)** (`src/ui/LodgeView.ts`) :
  - Lorsque `pendingMysteries === 0`, masquer `#inv-lodge-wrap` et afficher à la place une ligne sobre : `Aucun mystère en attente` (+ `Prochain possible dès J+X` si le cooldown `mysteryCooldownDays` est actif).

## Démarche TDD (Rouge → Vert → Refactor) & Critères d'acceptation

1. **Rouge (tests d’abord)** : Écrire d’abord dans `tests/UiLodge.test.ts` les assertions cibles des 5 onglets (ordre Agenda, Journée parfaite, 4 zones communes, checklist niveau, tarifs dynamiques Standard, barre vote Conseil, CTA Indices caché à 0) et constater l’échec.
   ```bash
   npx vitest run tests/UiLodge.test.ts tests/DesignResponsive.test.ts
   ```
2. **Vert (implémentation minimale)** : Refondre `templates.ts` et `LodgeView.ts` (en extrayant `src/ui/LodgeTabsView.ts` si nécessaire pour rester `<= 700` lignes) jusqu’au vert.
3. **Refactor & garde-fous** : vérifier qu’aucun fichier modifié ne dépasse **700 lignes** (`tests/FileSize.test.ts`) puis exécuter la validation complète :
   ```bash
   npm run typecheck && npm test && npm run build
   ```

### Checklist de tests à valider
- `tests/UiLodge.test.ts` (mettre à jour les sélecteurs nettoyés `#ph-spec-pending` / `#ph-quests` / `#ag-scroll-hint` et ajouter les assertions) :
  - Agenda : `#ag-planning` apparaît avant la liste d'interventions, la pastille *Journée parfaite* et la barre de progression du créneau actif s'affichent ;
  - Immeuble : 4 mini-jauges zones communes, checklist 3 conditions de niveau, lignes appartements avec loyer / alerte risque ;
  - Standard : boutons spécialistes affichent le tarif dynamique du palier actif et se désactivent sans panne ; clic sur le lien *voir Agenda* change d'onglet ;
  - Conseil : barre de chances d'adoption affichée en réunion ;
  - Indices : `#inv-lodge-wrap` caché quand 0 mystère.
- Vérifier `tests/FileSize.test.ts` (`≤ 700` lignes — attention à `src/ui/LodgeView.ts` qui est à 633 lignes : extraire les sous-renderers d'onglets si besoin dans `src/ui/LodgeTabsView.ts`).
