# Planning — emploi du temps du concierge (agenda façon Outlook)

La vue **Agenda** de la loge (📅) est une grille façon Outlook : **colonnes = jours** (J à J+4,
`CONFIG.planningDays`), **lignes = créneaux** de la journée de jeu (qui démarre à 6h) :

| Créneau | Horaires | Capacité |
|---|---|---|
| 🌅 Matin | 7h–11h | 4h |
| 🌇 Après-midi | 13h–17h | 4h |
| 🌙 Soir | 19h–21h | 2h |

Hors créneaux (la nuit), on peut **prendre** les quêtes : une action de **0h** se traite
instantanément, une action **> 0h** devra être planifiée dans les jours suivants.
Total : **10h/jour** (`CONFIG.planningSlots`).

## 1. Durée d'une action (0h–4h)

- Champ optionnel `hours` (entier 0–4) dans le JSON de la quête (voir `docs/QUESTS.md`).
- Sans `hours`, durée dérivée (`GameRules.questHours`) : `ap ≤ 1` en médiation = **0h**
  (« juste discuter »), sinon `min(4, ap + 1 si urgence 3)` → 1h/2h/3h/**4h** (très compliqué).
- Une action de **0h** se traite instantanément et n'occupe aucun créneau (même la nuit).

## 2. « Traiter maintenant » ou « planifier »

À l'ouverture de la fiche d'une quête :

- **Les 3 choix** = traiter maintenant : la quête est résolue immédiatement, mais ses
  `hours` doivent tenir dans le **créneau courant** ; si le créneau courant est plein (ou
  s'il est nuit), la résolution est bloquée et il faut **planifier** la quête.
- **📅 Planifier dans l'agenda…** : la loge s'ouvre en mode « choisir un jour » ; on clique
  l'en-tête d'un **jour** (J..J+4) et le **premier créneau de ce jour ayant assez d'heures
  restantes** est attribué automatiquement. Si aucun créneau du jour ne convient : soit on
  choisit un autre jour, soit on **annule un créneau déjà pris** (✕ sur une puce → malus
  `−CONFIG.unscheduleMalus` ⭑ pour la quête retirée), soit on **refuse** la quête
  (bouton ❌ → malus `−CONFIG.refuseMalus` ⭑). Un ✕ sur une puce annule aussi la
  planification (avec ce même malus).
- **Coût des quêtes : les heures remplacent les PA.** Résoudre une quête ne coûte plus de
  points d'action ; les PA restent pour les rondes, contrats et enquêtes (mystères).

## 3. Exécution et bonus de vitesse

- À l'arrivée d'un créneau (détection dans la boucle de jeu, temps normal à la vitesse
  choisie par le joueur), les quêtes planifiées dessus sont **résolues automatiquement**
  avec le meilleur choix (`GameRules.bestChoice`). Les mystères ne sont pas auto-résolus.
- **Bonus de vitesse** (`GameRules.reputationAfterDelay`, `CONFIG.speedBonusByDelay`) :
  ajouté au bonus de réputation **positif** du choix selon le retard entre réception
  (`receivedDay`) et résolution : **+3 ⭑ le jour même, +2 à J+1, +1 à J+2, 0 ensuite**.
  Les malus (réputation négative) ne changent pas. L'argent n'est pas affecté.
- **Jamais traitée** : la quête reste en file (bandeau « ⏰ en retard »), et l'escalade
  existante s'applique si la criticité atteint 1 (−5 ⭑, `QuestSystem.escalate`).
- Le planning est **persisté** dans la sauvegarde (`SaveData.schedule`) et reconstitué au
  chargement (`ScheduleSystem.rehydrate` respawn les quêtes planifiées dans la file).

## 4. Artisan : appeler un spécialiste ou faire soi-même

Pour une quête avec `specialist` (plombier, serrurier, detective, nettoyage), la fiche
propose en plus :

- **📞 Appeler un spécialiste** (onglet Standard) : payant, le **palier fixe le délai**
  (Urgence = aujourd'hui −30 💵, Standard = J+1/J+2 −12 💵, Éco = J+3/J+4 −6 💵).
  À l'arrivée, le spécialiste **résout toutes les quêtes de son type** encore en attente
  (avec le bonus de vitesse selon le retard) et **libère leurs créneaux planifiés**.
- **🔧 Le faire moi-même** : occupe les `hours` de la quête dans le créneau courant
  (si libre) et résout avec le meilleur choix, mais le **bonus de réputation positif est
  réduit à ×0,5** — « pas très bien fait » (`GameRules.selfDoneReputation`).

## 5. Vue admin

Onglet **📅 Planning** (`src/core/AdminPlanning.ts` → `AdminView`) : grille jours × créneaux
avec heures `used/capacity`, quêtes planifiées (titre, voisin, heures, jour/créneau prévu,
retard, bonus ⭑ après bonus de vitesse), bandeau « en retard », puces des interventions de
spécialistes, **jauge « Emploi du temps aujourd'hui »** (X/10h) dans l'onglet Jauges, et
tag 📅 sur les quêtes de la file.

## 6. Où est le code

- `core/GameRules.ts` : règles pures (créneaux, capacités, `questHours`, bonus de vitesse, grille).
- `core/GameConfig.ts` : `planningSlots`, `planningDays`, `speedBonusByDelay`, `refuseMalus`, `unscheduleMalus`, `selfDoneSatisfactionFactor`.
- `systems/ScheduleSystem.ts` : planifier (jour → créneau auto) / placeNow (créneau courant) / exécution au créneau / unschedule (malus) / rehydrate.
- `systems/QuestSystem.ts` : blocage nuit/créneau plein, 0 PA pour les quêtes, bonus de vitesse, `plan()`, `resolveSelfDone()`, `refuse()`.
- `systems/SpecialistSystem.ts` : intervention = toutes les quêtes du type, créneaux libérés.
- `ui/PlanningView.ts` + `ui/LodgeView.ts` : grille agenda + mode pick par jour. `ui/SheetView.ts` : boutons (Planifier / faire moi-même / refuser).
- `core/AdminPlanning.ts` + `ui/AdminView.ts` : onglet admin.
- Tests : `tests/Planning.test.ts`, `tests/QuestFlows.test.ts`, `tests/QuestSystem.test.ts`,
  `tests/SpecialistSystem.test.ts`, `tests/UiLodge.test.ts`, `tests/UiCore.test.ts`,
  `tests/AdminStats.test.ts`, `tests/UiAdmin.test.ts`, `tests/QuestSchema.test.ts` (champ `hours`).
