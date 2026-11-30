# UI/UX — inventaire des fonctionnalités et couverture de tests

Inventaire complet des fonctionnalités UI/UX de **Le Concierge**, avec pour chacune la couverture
de tests associée. Les tests vivent dans `tests/` (Vitest, environnement node, zéro dépendance ajoutée) :

- `tests/UX.test.ts` — logique d'affichage pure extraite dans `src/ui/ux.ts` (libellés, jauges,
  bulles projetées responsive, écran titre, game over) ;
- `tests/Settings.test.ts` — réglages/accessibilité persistés, sauvegarde `localStorage`, tutoriel ;
- `tests/DesignResponsive.test.ts` — contrats de design & responsive sur `index.html` + `src/style.css`
  (viewport mobile, safe-area, tailles de texte, réduction de mouvement, media queries, z-index, sélecteurs) ;
- `tests/GameRules.test.ts`, `tests/QuestData.test.ts`, `tests/CouncilRules.test.ts` — règles pures
  sous-jacentes (confiance, paliers, labels d'appartement, quêtes, conseil).

> Note : les tests tournent en node sans jsdom (aucune dépendance ajoutée). Le DOM est couvert via
> (a) les helpers purs de `src/ui/ux.ts` utilisés par `UI.ts`/`TitleScreen.ts`, et (b) les contrats
> textuels sur le CSS/HTML. Pour des tests DOM complets (jsdom + Testing Library) : ajouter les
> dev-dependencies le jour où besoin il y a.

## 1. Flux d'écrans

| Fonctionnalité | Implémentation | Tests |
|---|---|---|
| Écran de chargement (logo + « Chargement des Lilas… ») | `main.ts` (`#loading`, z-index 100) | `DesignResponsive` (z-index, sélecteur) |
| Écran titre : logo, tagline, record 🏆, immeuble actif, boutons **Continuer** (si save) / **Nouvelle partie** (confirmation 2 clics si une sauvegarde existe) / **Réglages** (panneau z-61 `.over-title` au-dessus du titre) ; jeu en pause derrière | `src/ui/TitleScreen.ts` + `titleHtml()` dans `src/ui/ux.ts` | `UX.test.ts` (`titleHtml` : bouton Continuer conditionnel, classes primary/secondary, record, nom de l'immeuble) |
| Tutoriel en 3 étapes contextuelles (1ʳᵉ quête → fiche ouverte → mystère), persisté (`leconcierge_tuto`) | `src/ui/Tutorial.ts` (`STEPS` exporté) | `Settings.test.ts` (3 étapes, contenus 💵/⭐/🔍, `isDone()` persisté) |
| Écran de game over : médaille 🥉≥3 j / 🥈≥5 j / 🥇≥10 j / 🏫, raison (viré si réputation 0, sinon faillite), jours tenus, quêtes résolues, record 🏆 + « Nouveau record ! », boutons Rejouer / Titre ; la sauvegarde est supprimée au game over (pas de « Continuer » sur une partie morte) | `UI.showGameOver` + `medalFor`/`gameOverText` dans `src/ui/ux.ts` | `UX.test.ts` (seuils de médaille, texte sur 4 lignes avec la bonne raison) + `Settings.test.ts` (`SaveSystem.submitScore` record) + `DesignResponsive` (`#over-text` en `pre-line`) |
| Menu pause **modal** (backdrop `#pause-backdrop` z-44 plein écran, clic = reprendre) : Reprendre / Réglages / 🛠️ Admin / Quitter vers le titre | `UI.showPauseMenu`, `#pausemenu` + `#pause-backdrop` | `DesignResponsive` (z-index 44/45, sélecteurs) + `UiAdmin.test.ts` (bouton admin → `onAdmin`) |
| **Interface admin 🛠️** (bouton du menu titre `#btn-tadmin` + menu pause `#btn-admin-pause`) : overlay z-62/63 à 6 onglets — **Jauges** (argent/réputation/entretien/entretien du jour X/2/moral moyen/amitié moyenne/PA/jour+phase+horloge 24h/palier/niveau de l’immeuble/propreté X/max/label taudis→prestige/sécurité/bruit moyen/emploi du temps X/10h/escalade/crédit/record, criticité < 20), **Quêtes** (file d’attente détaillée : ordre, criticité, report, urgence ; puis catalogue complet + état : en file, sortie aujourd’hui, arc lancé, mystère… + quêtes du pool des résidents arrivants), **Conseil** (intervalle J+4, réunion en attente/prochaine, réunions tenues, revenu/jour, facteur d’escalade, chance de vote, toutes les propositions avec état adopté ✅ et sponsor, exclusions votées des voisins aimés à 0), **👤 Personnages** (fiche par personnage connu : portrait, lore, métier, ton, moral/amitié, affinités, quêtes liées, sponsor au conseil, installé ou non — `AdminCharacters.ts`), **📅 Planning** (grille J..J+4 × créneaux matin/aprem/soir, heures utilisées, entrées planifiées + retards — `AdminPlanning.ts` + `AdminPlanningView.ts`), tags **🔨 travaux visuels** (élément + niveau) sur les propositions du conseil, ligne de vie (repos/carrrière/avertissements/infestation/visites) sur les fiches 👤 Personnages, **Autres** (grille des appartements, résidents+confiance/moral/amitié/baseline/statut, pool de résidents, parties communes, entretien du jour, spécialistes prévus, contrat actif + progression, compétences, cas, indices, alliances, crédit, entretiens). Ligne meta `#adm-meta` : immeuble · Jn · record · vitesse/pause · phase + 🕐 heure 24h (HHhMM via `clockText`) + % de journée. Au titre : état de la sauvegarde ; en pause : état live. Échap/backdrop ferment | `AdminStats.build` (pur, `src/core/AdminStats.ts`) + `AdminView` (`#admin`, onglets `.atab`), wiring `main.ts` (`openAdmin`/`closeAdmin`) | `AdminStats.test.ts` (snapshots, jauges, quêtes+pool+file, conseil sponsor/exclusions, autres) + `UiAdmin.test.ts` (rendu onglets, nouveaux éléments, fermeture, boutons menu titre/pause) |

## 2. HUD (barre supérieure)

| Fonctionnalité | Implémentation | Tests |
|---|---|---|
| Jauges **argent 💰**, **réputation ⭐** et **entretien 🧹** (`g-upkeep` = moyenne des conditions des parties communes, `GameRules.buildingUpkeep`) : remplissage (min visible 6 %, 0 si vide), libellé icône+valeur, flèche de tendance ▲/▼ (classes `up`/`down`), état `critical` < 20 (pulse rouge), `role="progressbar"` + `aria-valuenow` mis à jour | `UI.setGauge`/`refreshGauges` + pilule **⚡ PA** (`#ap-pill`, `LodgeView.refreshAp`) dans la même ligne `.hud-gauges`, à côté de `g-upkeep` (état `critical` ≤ 3 PA) + `gaugeFillWidth`/`gaugeTrend`/`isGaugeCritical`/`GAUGE_ICONS` dans `ux.ts` | `UX.test.ts` (toutes les règles ci-dessus) + `UiCore.test.ts` (`g-upkeep`) + `DesignResponsive` (`.gauge .trend.up/.down`, `.gauge.critical`, `#g-upkeep .fill`) |
| Pilule horloge en haut à droite : icône de phase (🌅 aube / ☀️ jour / 🌇 crépuscule / 🌙 nuit) + « HHhMM » répartie sur 24 h et calée sur le cycle (aube 6h à p=0, midi 12h, crépuscule 18h, minuit 0h) | `UI.setClock` (boucle `animate` de `main.ts`) + `clockText`/`phaseIcon` dans `ux.ts`, `TimeSystem.hourAt`/`progressAtHour` | `UX.test.ts` (`clockText` : format 24 h + cohérence cycle) + `TimeSystem.test.ts` (heure ↔ cycle) + `UiCore.test.ts` (`#clock`) + `DesignResponsive` (`#clock`) |
| Palier de l'immeuble : Crise / Niv. 1 / Rénové / Prestige, affiché dans l'admin (plus de badge dans le HUD) | `AdminView` + `TIER_NAMES` dans `ux.ts` | `UX.test.ts` (noms) + `GameRules.test.ts` (`buildingTier`) + `UiAdmin.test.ts` |
| Barre de progression de la journée sous le HUD, couleur selon la phase (`.phase-dawn/day/dusk/night`), clampée [0,100] %, **frise graduée 6h / Midi / 18h** (`.tl-mark`/`.tl-tick`/`.tl-label` injectés dans `#day-progress`, positions calées sur le cycle : aube 6h à p=0, crépuscule 18h à p=0.5) | `UI.setDayProgress` + `dayProgressWidth`/`DAY_TIMELINE_MARKS` dans `ux.ts`, `TimeSystem.DAY_START_HOUR`/`hourAt`/`progressAtHour`, `UI.renderTimelineMarks` | `UX.test.ts` (clamp, repères) + `TimeSystem.test.ts` (heure ↔ cycle) + `UiCore.test.ts` (repères DOM) + `DesignResponsive` (4 classes `.phase-*`, `.tl-*`) |
| Barre du bas `#cta-bar` (`space-between`) : ⏸ **pause** à gauche (icône/aria-label selon état), 🧹 **CONCIERGE** au centre (badge « ! »), ×1/×5 **vitesse** à droite (classe `active`, `aria-pressed`) ; bouton **ENQUÊTER** retiré du bas et intégré à la loge (onglet Indices, `#btn-lodge-investigate`) | `UI.build`/`init`, `LodgeView.init`, `refreshPause`/`refreshSpeed`/`refreshConciergeBadge`/`refreshMysteries` | `UiCore.test.ts` (structure `#cta-bar`/`.hud-gauges`, clics), `UiLodge.test.ts` (clic ENQUÊTER → `onMagnifier`), `DesignResponsive` (`.hbtn`, `.cta-side`, `#inv-lodge-wrap`) |
| HUD masquable (écran titre) : `setHudVisible` | `UI.setHudVisible` | couvert par le flux titre (`main.ts`) |

## 3. Quêtes en cours : bulles 3D projetées + file du bas

| Fonctionnalité | Implémentation | Tests |
|---|---|---|
| Bulles projetées au-dessus des appartements : avatar (portrait, ou marqueur si mystère), titre (« Partie X/5 · … » pour les arcs), voisin, mini-barre de temps restant, badge `!` / compte à rebours / `?` mystère, état `urgent` si criticité > 0.65 | `UI.spawnBubble`/`updateBubbles` + `questLabel`/`bubbleBarWidth`/`bubbleBadgeText`/`isUrgentBubble` dans `ux.ts` | `UX.test.ts` (labels Partie X/5, barres 100→4 %, badges `!`/`10`/`3`/`?`, seuil urgent 0.65) + `DesignResponsive` (`.quest-bubble.urgent/.mystery`) |
| **Layout responsive des bulles** : portrait < 680 px (bulles épinglées aux bords, écart 58 px) vs paysage (suivi du point projeté, écart 66 px), clamp vertical (jamais sous le HUD ni la zone basse : marges 146/126 px), anti-chevauchement par colonne, coordonnées arrondies | `computeBubblePos` + constantes `BUBBLE_*` dans `ux.ts` | `UX.test.ts` (portrait vs paysage, clamps haut/bas, anti-overlap 58/66, arrondi) |
| File de quêtes en bas : état vide « ✨ Tout est calme… », cartes (marqueur, titre, voisin, classes `is-mystery`/`urgent` comme les bulles), hauteur de zone fixe (`min-height` sur `#queue-wrap` : la rue ne bouge plus), scrollbar masquée | `UI.spawnCard`/`setEmpty`, `#queue`/`.card` | `DesignResponsive` (`#queue`, `#empty-state`, `.card.is-mystery`) |
| Bouton 🔍 « ENQUÊTER » intégré à la **loge du concierge** (onglet Indices, `#btn-lodge-investigate` + badge `#inv-lodge-badge`), badgé du nombre de mystères en attente (classes `has-mystery` / `no-mystery` grisé à 0) | `UI.refreshMysteries`, `LodgeView.init` | `UiCore.test.ts` (`refreshMysteries` sur `#inv-lodge-badge`) + `UiLodge.test.ts` (clic → `onMagnifier`) + `DesignResponsive` (`.investigate-cta`, `.cta-badge`, `#inv-lodge-wrap`) |

## 4. Fiche de quête (bottom sheet)

| Fonctionnalité | Implémentation | Tests |
|---|---|---|
| Poignée + bouton ✕ + fermeture par le backdrop | `#sheet`, `.sheet-handle`, `.sheet-close` | `DesignResponsive` (sélecteurs, z-index 19/20, `sheetIn`) |
| Portrait encadré de la couleur du voisin, nom, **pilule de confiance** (étoiles ★ / ⛈ + libellé, classes pos/neg/neu, plage −2…+3), lore avec ton (normal/comique/absurde) | `UI.showSheet` + `trustPill` dans `ux.ts` | `UX.test.ts` (`trustPill` pour 3/1/0/−1/−2) + `GameRules.test.ts` (`trustLabel`, `clampTrust`) + `DesignResponsive` (`.trust-pill.pos/.neg/.neu`) |
| Titre, description, **3 choix avec impact pré-affiché** (`+5 💵` vert / `−10 ⭐` rouge, delta 0 masqué) | `deltaSpan` + `deltaInfo` dans `ux.ts` | `UX.test.ts` (`deltaInfo` : format, pos/neg, null si 0, `invertColor`) + `DesignResponsive` (`.delta.pos/.neg`) |
| Bouton « 🔍 Lancer l'enquête » visible uniquement pour les mystères | `UI.showSheet` (`btn-investigate`) | `DesignResponsive` (`.inv-btn`) |

## 5. Enquête guidée (mystères)

| Fonctionnalité | Implémentation | Tests |
|---|---|---|
| Overlay plein écran : titre ENQUÊTE, compteur « Indices x/3 », briefing, 3 boutons indices (check ✓ après lecture), note de déblocage, 3 suspects **désactivés tant qu'aucun indice lu**, ligne d'info, bouton ✕ « Annuler » + clic sur le fond (`onCancelInvestigation` → `InvestigationController.cancel` : la quête reste en file, caméra reset) | `UI.showInvestigation`/`markClueRead`/`setSuspectsEnabled`/`showClue`, `#investigation` | `DesignResponsive` (z-index 30, `.inv-btn`, `.inv-suspect`, `.clue-check`, carte `min(96vw, 32rem)` / `66vh`) + logique accusation : `GameRules`/`InvestigationController` |

## 6. Loge du concierge (3 bottom sheets)

| Fonctionnalité | Implémentation | Tests |
|---|---|---|
| Backdrop commun + fermeture **unique** (✕ / backdrop sur `#lodge` seul — plus de handle/✕ dupliqués par onglet) ; hauteur fixe `min(74vh, 40rem)` en colonne flex (onglets fixes, contenu scrollé : la hauteur du panneau ne varie plus) | `#lodge-backdrop`, `.lodge-sheet` | `DesignResponsive` (z-index 19/20, hauteur fixe) |
| **Agenda 📅** : pilule jour+phase, barre de progression de la journée **graduée 6h / Midi / 18h** (`.ag-timeline` + `.ag-marks`), 4 rondes de la loge (phase courante surlignée), rendez-vous = file de quêtes (barre de criticité, états urgent/mystère, libellé d'appartement), état vide ; clic → ouvre la fiche | `UI.showAgenda`/`refreshAgendaProgress` + `PHASE_META` + `DAY_TIMELINE_MARKS` | `UX.test.ts` (`PHASE_META` 4 rondes avec devoirs) + `UiLodge.test.ts` (repères 6h/Midi/18h) + `DesignResponsive` (`.ag-timeline`, `.ag-marks .tl-*`, `.ag-routine.current`, `.ag-row`, `.ag-apt`) + `GameRules.test.ts` (`apartmentLabel`) |
| **Téléphone 📞** : compteur « N appel(s) », appels en attente avec avatar (portrait, ou marqueur + « Numéro masqué » si mystère), pastille « Décrocher » → fiche, badge HUD du nombre d'appels, état vide ; **spécialistes/sociétés** (`data-kind` : plombier, serrurier, détective -12 💰 ; **société de nettoyage `nettoyage` -30 💰** qui restaure toutes les parties communes à l'arrivée) | `UI.showPhone`/`refreshPhoneBadge`/`buildPhoneRow`, `SpecialistSystem.call` (coût par `KIND_COST`) + `onNewDay` (nettoyage → +40 🧹 partout) | `SpecialistSystem.test.ts` (coûts, arrivée nettoyage) + `DesignResponsive` (`.ph-row`, `.ph-avatar`, `.ph-answer`, `.ph-spec-btn`) |
| **Conseil syndical 🏛️** : pilule « Réunion Jn » / « Prochaine : Jn », ordre du jour (3 propositions : icône 🔧/📜, titre, description, effets, bouton Proposer **désactivé si fonds insuffisants**), chips des règles/améliorations votées avec compteurs, badge HUD « ! » | `UI.showCouncil`/`renderCouncil` + `COUNCIL_KIND_META` dans `ux.ts` | `UX.test.ts` (`COUNCIL_KIND_META`) + `DesignResponsive` (`.cs-row`, `.cs-chip`) + `CouncilRules.test.ts` (vote, revenus, escalade) |
| **Immeuble 🏠 — entretien** : parties communes avec barres de condition + bouton Ronde ; ligne **compteur « X/2 tâches traitées aujourd'hui »** (les tâches d'entretien arrivent dans la file comme des quêtes, reportables, max 2/jour) | `LodgeView.renderImmeuble` (`im-maint`), `GameManager.maintenanceDoneToday`, `CONFIG.maintenanceMaxPerDay` | `UiLodge.test.ts` (compteur X/2) + `MaintenanceRules.test.ts` (plafond, `pickMaintenanceTask`, `maintenanceQuest`, save/load) + `QuestFlows.test.ts` (spawnQuest, plafond, postpone) + `CommonAreaSystem.test.ts` (spawn, pénalité) + `GameData.test.ts` (`maintenance.json`) |

## 7. Réglages & accessibilité

| Fonctionnalité | Implémentation | Tests |
|---|---|---|
| Sons (sfx WebAudio), vibrations (`navigator.vibrate`), **taille de texte S/M/L** (`data-textsize` sur `<html>` : 14/16/18 px), **réduction des animations** (défaut = `prefers-reduced-motion`, propagée au monde 3D, `data-reducedmotion="1"`) ; persistés (`leconcierge_settings`) ; retour au menu pause si ouvert depuis la pause ; depuis le titre, le panneau passe en z-61 (`.over-title`) au-dessus de l'écran titre | `GameConfig.loadSettings/saveSettings/applySettings`, panneau `#settings` | `Settings.test.ts` (défauts, prefers-reduced-motion, round-trip, stockage corrompu/indisponible, `applySettings` sur le DOM) + `DesignResponsive` (`data-textsize`, `prefers-reduced-motion`, `data-reducedmotion="1"`) |
| Ligne « Télécharger l'APK » si un build plus récent est publié (live update) | `UI.refreshUpdateRow`, `src/updater.ts` | `DesignResponsive` (`.set-row`) |
| **Plein écran edge-to-edge** : le jeu occupe toute la hauteur de l'écran — coquille `html, body` en `100dvh` (fallback `100%`), `#app` en `position: fixed; inset: 0`, et côté APK le thème Android généré est patché après `cap sync` (`tools/android-edge-to-edge.mjs` : barres système transparentes, `windowLayoutInDisplayCutoutMode=shortEdges`, fond `#0d1b3e` via `android.backgroundColor`). **Marges en haut pour la barre système et la caméra** : HUD en `padding-top: max(0.45rem, env(safe-area-inset-top))` (+ côtés `env(safe-area-inset-left/right)`), textes flottants décalés du safe-area top, lobby en safe-area bottom/côtés ; les bulles restent clampées sous la vraie hauteur du HUD (`minY`) ; `touch-action: manipulation`, zoom verrouillé (`maximum-scale=1.0, user-scalable=no`), `viewport-fit=cover`, `theme-color` | `index.html` + `style.css` + `screens.css` + `capacitor.config.ts` + `tools/android-edge-to-edge.mjs` + `web.yml` | `DesignResponsive` (index.html + CSS + config + workflow + script, exécution réelle du patch sur fixture) |
| aria-labels sur les boutons (⏸ Pause/Reprendre et ×1/×5 Vitesse en bas dans `#cta-bar`, 🧹 Concierge, 🔍 Enquête dans la loge, onglets, Fermer) | template `UI.build` + `aria-pressed` (pause/vitesse/onglets loge) + `role="progressbar"` (jauges) | couvert par revue de code (template HTML) + `UX.test.ts` |
| Raccourcis clavier : **Échap** ferme l'overlay du dessus (réglages > pause > enquête > loge > fiche), **Espace** = pause/reprendre ; curseur `pointer` au survol des appartements 3D ; bulles clampées sous la **vraie hauteur du HUD** (`minY` dynamique passé à `computeBubblePos`) | `main.ts` (keydown), `src/utils/InputRaycaster.ts` (pointermove), `UI.updateBubbles` + `computeBubblePos(minY)` dans `ux.ts` | `UX.test.ts` (minY explicite vs défaut 74) |
| Cibles tactiles ≥ 44 px (WCAG 2.5.5) : `.hbtn`/`.sheet-close`/`.inv-x` en 2,75 rem, `.ltab`/`.round-btn` en `min-height: 44px` ; contraste AA des libellés de section de la loge (`#7a4d12`) | feuilles CSS | `DesignResponsive.test.ts` (contrats hauteur fixe, cibles, contraste) |

## 8. Feedback & responsive global

| Fonctionnalité | Implémentation | Tests |
|---|---|---|
| Toasts (3 s, `role="status"`/`aria-live="polite"`), textes flottants +/− (1,2 s, classes pos/neg), flash d'erreur plein écran, ripple au tap sur chaque bouton | `UI.toast`/`floatText`/`flash`/`bindRipples` | `DesignResponsive` (`#toast` z 70, `#float-layer` z 66, `#flash` z 65 + `@keyframes flashFade`, `.float-text.pos/.neg`, `@keyframes ripple`) |
| sfx synthétisés (tap, quête, indice, succès, erreur, game over) + haptique | `src/audio.ts` | logique de volume/haptique liée aux réglages (`Settings.test.ts`) |
| Resize : renderer + caméra orthographique + arrière-plan recadrés à chaque `resize` | `main.ts` (`window.addEventListener('resize', …)`) | comportement runtime ; contrat responsive couvert par `computeBubblePos` (portrait/paysage) + media queries CSS |
| Ordre des couches z-index (HUD 15 < sheets 20 < enquête 30 < game over 40 < backdrop pause 44 < pause 45 < tutoriel 55 < titre 60 < réglages-sur-titre 61 < flash 65 < flottants 66 < toast 70 < chargement 100) | feuilles CSS | `DesignResponsive.test.ts` (valeurs exactes + ordre) |

## 9. Persistance (localStorage)

| Clé | Contenu | Tests |
|---|---|---|
| `leconcierge_save` | partie (jauges, jour, quêtes résolues, confiance, conseil) — auto à chaque action | `Settings.test.ts` (`SaveSystem.save/load/clear`, JSON corrompu) |
| `leconcierge_best` | record de jours | `Settings.test.ts` (`submitScore`/`getBest`) |
| `leconcierge_settings` | réglages (sons, haptique, taille texte, mouvements) | `Settings.test.ts` (défauts + round-trip + `applySettings`) |
| `leconcierge_tuto` | tutoriel vu | `Settings.test.ts` (`Tutorial.isDone`) |

## Commandes

```bash
npm test           # tous les tests Vitest (logique + UX + design/responsive)
npm run typecheck  # tsc --noEmit (src + tests)
npm run build      # typecheck + build Vite
```
