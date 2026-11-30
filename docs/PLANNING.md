# Planning — emploi du temps du concierge (agenda façon Outlook)

La vue **Agenda** de la loge (📅) est une grille façon Outlook : **colonnes = jours** (J à J+4,
`CONFIG.planningDays`), **lignes = créneaux** de la journée de jeu (qui démarre à 6h) :

| Créneau | Horaires | Capacité |
|---|---|---|
| 🌅 Matin | 8h–12h | 4h |
| 🌇 Après-midi | 14h–18h | 4h |
| 🌙 Soir | 20h–22h | 2h |

Hors créneaux (la nuit), rien n'est traitable : les quêtes `when: "night"` arrivent la nuit
mais se traitent dans un créneau du lendemain. Total : **10h/jour** (`CONFIG.planningSlots`).

## 1. Durée d'une action (0h–4h)

- Champ optionnel `hours` (entier 0–4) dans le JSON de la quête (voir `docs/QUESTS.md`).
- Sans `hours`, durée dérivée (`GameRules.questHours`) : `ap ≤ 1` en médiation = **0h**
  (« juste discuter »), sinon `min(4, ap + 1 si urgence 3)` → 1h/2h/3h/**4h** (très compliqué).
- Une action de **0h** se traite instantanément et n'occupe aucun créneau.

## 2. « Traiter maintenant » ou « planifier »

À l'ouverture de la fiche d'une quête :

- **Les 3 choix** = traiter maintenant : la quête est résolue immédiatement, mais ses
  `hours` sont réservées dans le **premier créneau disponible à partir du créneau courant**
  (déborde sur les suivants, puis les jours suivants ; si tout est plein sur l'horizon,
  déborde quand même sur le créneau courant, signalé « ⏱ créneaux pleins »).
- **📅 Planifier dans l'agenda…** : la loge s'ouvre en mode « choisir un créneau » ; seules
  les cellules avec assez d'heures restantes (`remaining ≥ hours`) sont cliquables. La quête
  reste en file, marquée dans la grille. Un ✕ sur une puce annule la planification.

## 3. Exécution et décroissance du bonus

- À l'arrivée d'un créneau (changement de créneau détecté dans la boucle de jeu,
  `ScheduleSystem.onSlotReached`), les quêtes planifiées dessus sont **résolues
  automatiquement** avec le meilleur choix (`GameRules.bestChoice`). Les mystères ne sont
  pas auto-résolus : un toast invite à lancer l'enquête.
- **Bonus de réputation décroissant** : `−CONFIG.repDecayPerDay` (2) par jour de retard
  entre la réception (`receivedDay`) et la résolution, plancher 0 (`GameRules.reputationAfterDelay`).
  Les malus (réputation négative) ne s'adoucissent pas. L'argent n'est pas affecté.
- **Jamais traitée** : la quête reste en file, son bonus continue de fondre (bandeau
  « ⏰ en retard »), et l'escalade existante s'applique si la criticité atteint 1 (−5 ⭑,
  `QuestSystem.escalate`).
- Le planning est **persisté** dans la sauvegarde (`SaveData.schedule`) et reconstitué au
  chargement (`ScheduleSystem.rehydrate` respawn les quêtes planifiées dans la file).

## 4. Artisan : appeler un spécialiste ou faire soi-même

Pour une quête avec `specialist` (plombier, serrurier, detective, nettoyage), la fiche
propose en plus :

- **📞 Appeler un spécialiste** (onglet Standard) : payant, le **palier fixe le délai**
  (Urgence = aujourd'hui −30 💵, Standard = J+1/J+2 −12 💵, Éco = J+3/J+4 −6 💵),
  appel liÉ à la quête. L'intervention est visible dans l'agenda (puce dans l'en-tête du jour).
- **🔧 Le faire moi-même** : occupe les `hours` de la quête dans l'emploi du temps
  (comme « maintenant ») et résout avec le meilleur choix, mais le **bonus de réputation
  positif est réduit** à `×CONFIG.selfDoneSatisfactionFactor` (0,5) — « pas très bien fait »
  (`GameRules.selfDoneReputation`). Les malus ne changent pas.

## 5. Vue admin

Nouvel onglet **📅 Planning** (`src/core/AdminPlanning.ts` → `AdminView`) :
grille jours × créneaux avec heures `used/capacity`, quêtes planifiées (titre, voisin,
heures, jour/créneau prévu, retard en jours, bonus ⭑ après décroissance), bandeau
« en retard », puces des interventions de spécialistes, **jauge « Emploi du temps
aujourd'hui »** (X/10h) dans l'onglet Jauges, et tag 📅 sur les quêtes de la file.

## 6. Où est le code

- `core/GameRules.ts` : règles pures (créneaux, capacités, `questHours`, décroissance, grille).
- `core/GameConfig.ts` : `planningSlots`, `planningDays`, `repDecayPerDay`, `selfDoneSatisfactionFactor`.
- `systems/ScheduleSystem.ts` : planifier / placer / exécuter au créneau / reconstituer.
- `systems/QuestSystem.ts` : consommation des heures à la résolution, options `daysDelayed`/`selfDone`.
- `ui/PlanningView.ts` + `ui/LodgeView.ts` : grille agenda + mode pick. `ui/SheetView.ts` : boutons.
- `core/AdminPlanning.ts` + `ui/AdminView.ts` : onglet admin.
- Tests : `tests/Planning.test.ts` (règles + flux), `tests/UiLodge.test.ts`, `tests/UiCore.test.ts`,
  `tests/AdminStats.test.ts`, `tests/UiAdmin.test.ts`, `tests/QuestSchema.test.ts` (champ `hours`).
