# Schéma des quêtes — `public/data/quests/` (lecture IA)

Ce document est le **contrat de lecture/écriture** des quêtes/missions du jeu. Il décrit
exactement la structure des fichiers JSON, champ par champ, les valeurs autorisées et les
liens entre fichiers. L'interface TypeScript équivalente est `QuestData` dans
`src/core/types.ts` ; le test `tests/QuestSchema.test.ts` **fait respecter** ce contrat
(clés inconnues interdites, enums, ids, sprites, références croisées).

## 1. Organisation des fichiers (modulaire)

```
public/data/quests/
  index.json      tableau ordonné de noms de fichiers, ex. ["part-01.json", ...]
  part-01.json    tableau d'objets quête — quêtes spéciales de l'immeuble + premières mini-quêtes
  part-02..09.json  ~2 résidents par fichier (mme_dubois+lucas, lucas+martin, ...)
  part-10.json    fin (leon)
```

- `main.ts` charge `index.json` puis chaque `part-*.json`, et **aplatit** le tout en une
  seule liste (`gm.quests`, 162 quêtes). L'ordre des fichiers n'a pas d'importance métier.
- `public/data/pool_quests_a.json` / `pool_quests_b.json` (hors `quests/` : ni dans `index.json`
  ni dans `building.json`)
  contiennent les **quêtes personnelles des 12 résidents du pool** (`residents_pool.json`, 20
  résidents possibles au total avec les 8 de base) : `residentId` = id d'un résident du pool.
  `main.ts` les charge dans `gm.poolResidentQuests` ; `QuestSystem.trySpawn` les inclut dans le
  tirage dès que le résident est arrivé dans l'immeuble, et `OccupancySystem` en tire une à
  l'emménagement.
- **Une quête = un objet JSON autonome** : tout ce qui sert à la faire apparaître et la
  résoudre est dans l'objet lui-même ou référencé par un `id` stable (résident, cas,
  tâche d'entretien, quête suivante…). Aucun texte d'affichage n'est en dur dans le code.
- Chaque fichier reste sous la limite des 700 lignes (`docs/CODING_RULES.md`, test
  `tests/FileSize.test.ts`).

## 2. Contrat de schéma d'une quête (`QuestData`)

| Champ | Type | Requis | Valeurs / format | Sémantique |
|---|---|---|---|---|
| `id` | string | oui | unique, minuscules, tirets/underscores (`fuite`, `mme_dubois_arc1_p2`) | clé stable : sauvegarde (`questSpawnedOn`), arcs, cascades, marker par défaut |
| `title` | string | oui | texte libre (français) | titre affiché (carte, bulle, fiche) ; les arcs sont préfixés « Partie X/Y » par l'UI |
| `description` | string | oui | texte libre, souvent `Nom : « … »` | texte de la doléance dans la fiche |
| `residentId` | string | oui | `id` d'un résident de `residents.json` (ou `residents_pool.json`) | détermine l'appartement où la bulle/marqueur 3D apparaît |
| `mystery` | booléen | oui | `true`/`false` | `true` = quête d'enquête (badge « ? », mode enquête guidée) |
| `caseId` | string | oui | `id` d'un cas de `cases.json` si `mystery: true`, sinon `""` | lien vers l'affaire d'enquête |
| `choices` | array | oui | 3 choix pour une quête normale ; ≥ 1 pour un mystère | voir §3 |
| `urgence` | number | oui | `1` \| `2` \| `3` | priorité d'affichage (badge « ! » / compte à rebours) et coût PA par défaut |
| `ap` | number | oui | entier ≥ 1 | coût en points d'action pour résoudre (souvent égal à `urgence`) |
| `xpTrack` | string | non | `"bricolage"` \| `"mediation"` \| `"enquete"` | compétence créditée (+XP) à la résolution |
| `marker` | string | non | un des 7 marqueurs (voir §5) ; défaut = `id` | sprite `public/sprites/marker_<marker>.png` (carte + bulle) |
| `when` | string | non | `"day"` \| `"night"` | la quête ne spawn **que** dans cette phase (`day` = aube/jour, `night` = crépuscule/nuit) |
| `involves` | string | non | `id` d'un autre résident (voisin de palier ou du dessus) | voisin impliqué dans la doléance (impacte les alliances à la résolution) |
| `chain` | string | non | nom d'arc (`mme_dubois_arc1`) | quête d'un **arc suivi** (avec `part`/`parts`/`next`) |
| `part` | number | si chain | entier 1..`parts` | numéro de la partie dans l'arc |
| `parts` | number | si chain | `5` | longueur totale de l'arc |
| `next` | string | non | `id` d'une quête | partie suivante de l'arc, déclenchée automatiquement à la résolution |
| `cascade` | string | non | `id` d'une quête (statique ou générée, ex. `fuite_propagee`) | quête déclenchée en réaction (ex. la fuite se propage au dessous) |
| `specialist` | string | non | `"plombier"` \| `"serrurier"` \| `"detective"` \| `"nettoyage"` | la doléance peut être confiée à un spécialiste payant (onglet Standard) |
| `maintenance` | string | non | `id` d'une tâche de `maintenance.json` | **réservé aux quêtes générées** par `maintenanceQuest()` : tâche d'entretien de l'immeuble (max 2 traitées/jour par le concierge) |
| `hours` | number | non | entier `0`–`4` | durée de l’action dans l’emploi du temps (0 = simple discussion, 4 = très compliqué) ; défaut dérivé de `ap`/`urgence` (`GameRules.questHours`, voir [PLANNING.md](PLANNING.md)) |

Règles transversales :

- `mystery: true` ⇔ `caseId` non vide et cas existant dans `cases.json` avec `questId === id`.
  Une quête non-mystère a exactement **3 choix** et `caseId: ""`.
- `chain` ⇒ `part` + `parts` renseignés ; `next` pointe vers la partie `part+1` du même arc.
  Seule la `part === 1` est dans le pool de spawn (`GameRules.poolQuests`).
- `marker` (ou à défaut `id`) doit correspondre à un sprite existant
  `public/sprites/marker_<marker>.png` — testé par `tests/QuestSchema.test.ts`.
- `building.json` liste dans `quests` **exactement** tous les `id` des quêtes.

## 3. Les choix (`choices`)

Chaque choix : `{ "label": string, "money": number, "reputation": number, "result": string }`.

- `money` / `reputation` = **deltas** appliqués aux jauges (clampés 0–100) au clic ; le coût
  en PA du choix est dérivé de la valence (`GameRules.choiceApCost`) et affiché avant le clic.
- `result` = texte affiché après le choix ; convention : récap des deltas entre parenthèses,
  ex. `"Plombier réparé. (-10 argent, +5 réputation)"`.
- Un mystère a souvent un seul choix « Enquêter » qui ouvre le mode enquête (`caseId`).

## 4. Règles de spawn consommées par `QuestSystem`

- Pool de spawn : quêtes sans `chain`, ou `part === 1` ; max 1 spawn par quête et par jour
  (`questSpawnedOn`), arcs uniques (`arcsStarted`), max 2 quêtes d'arc par jour.
- File d'attente max 5 ; les apparitions sont **réparties sur toute la journée** : le délai
  jusqu'au prochain spawn est tiré au hasard entre 50 % et 150 % d'un créneau
  `dayDuration / maxQueue` (36 s, doublé la nuit), réinitialisé à chaque changement de jour —
  plus de rafale de quêtes dès la première minute (`GameRules.questNextDelay`).
- `when` filtre la phase ; un résident absent (travail / vacances / vacant) ne génère pas
  de quête (sauf urgences et quêtes de vacances).
- Si une quête est ignorée trop longtemps, elle s'échelonne (−5 réputation, humeur
  « mécontent ») ; `cascade` peut alors se déclencher.

## 5. Fichiers croisés (référencés par `id`)

| Fichier | Lien depuis une quête |
|---|---|
| `residents.json` / `residents_pool.json` | `residentId`, `involves` |
| `building.json` | champ `quests` = liste exacte de tous les `id` |
| `cases.json` | `caseId` ↔ cas dont `questId` = id de la quête (mystères : 3 indices, 3 suspects, `correct`, `success`/`fail`, récompenses `money`/`reputation`, indice global `clue` + `cluePointsTo`/`clueExonerates`) |
| `maintenance.json` | `maintenance` (quêtes générées uniquement) |
| `public/sprites/marker_*.png` | `marker` (7 disponibles : `automate`, `chat`, `colis`, `dispute`, `facture`, `fuite`, `telescope`) ; défaut = `id` |

**Quêtes générées en code** (mêmes champs, produites par `src/core/specialQuests.ts`) :
`fuite_propagee`, `loyer_impaye`, `arroser_plantes`, `recuperer_courrier`, `cambriolage`,
`etat_des_lieux`, `visite_appartement` (via `specialQuest(id, residentId)`), les événements du
simulateur de vie (`avertissement`, `licenciement`, `redoublement`, `promotion`, `voiture_neuve`,
`frequentation_douteuse`, `infestation` — voir `src/systems/LifeSimSystem.ts`), et les tâches
d'entretien `maintenanceQuest(task, areaName, uid)` → id `maint_<taskId>_<uid>` avec
`maintenance: task.id` (2 choix : faire soi-même / ignorer).

## 6. Exemples

Quête normale :

```json
{
  "id": "fuite",
  "title": "Fuite d'eau",
  "description": "Mme Dubois : « La salle de bain du dessus fuit sur mon plafond ! »",
  "residentId": "mme_dubois",
  "mystery": false,
  "caseId": "",
  "choices": [
    { "label": "Payer un plombier", "money": -10, "reputation": 5, "result": "Plombier réparé, Mme Dubois est ravie. (-10 argent, +5 réputation)" },
    { "label": "Colmater vous-même", "money": -2, "reputation": 3, "result": "Colmatage amateur... Ça tient pour l'instant. (-2 argent, +3 réputation)" },
    { "label": "Ignorer pour l'instant", "money": 0, "reputation": -8, "result": "L'eau continue de couler... (-8 réputation)" }
  ],
  "urgence": 3,
  "ap": 3,
  "xpTrack": "bricolage",
  "cascade": "fuite_propagee"
}
```

Partie d'arc (la suivante est lancée via `next`) :

```json
{
  "id": "mme_dubois_arc1_p1",
  "title": "Affiche sauvage dans le hall",
  "description": "Mme Dubois : « Une affiche de soirée est collée dans le hall sans autorisation. »",
  "residentId": "mme_dubois",
  "mystery": false,
  "caseId": "",
  "marker": "dispute",
  "chain": "mme_dubois_arc1",
  "part": 1,
  "parts": 5,
  "choices": [ /* 3 choix */ ],
  "next": "mme_dubois_arc1_p2",
  "urgence": 1,
  "ap": 1,
  "xpTrack": "mediation"
}
```

Mystère (enquête guidée via `caseId`) :

```json
{
  "id": "colis",
  "title": "Colis volé",
  "description": "Lucas : « Mon colis a disparu du hall cette nuit ! »",
  "residentId": "lucas",
  "mystery": true,
  "specialist": "detective",
  "caseId": "colis_vole",
  "choices": [ /* dont « Enquêter » */ ],
  "urgence": 3,
  "ap": 3,
  "when": "night",
  "xpTrack": "enquete"
}
```

## 7. Checklists

**Ajouter une quête normale** : `id` unique en minuscules ; `residentId` existant ;
`mystery: false`, `caseId: ""` ; exactement 3 `choices` ; `urgence` 1–3 et `ap` ≥ 1 ;
`marker` parmi les 7 sprites (ou `id` = nom de marker) ; éventuellement `when`,
`involves` (voisin palier/dessus), `specialist`, `cascade`, `xpTrack`.

**Ajouter un arc de 5 parties** : un `chain` unique par arc, 5 objets avec `part` 1..5,
`parts: 5`, `next` de la partie N vers la N+1 (la partie 5 n'a pas de `next`) ; seule la
partie 1 spawn dans le pool, les suivantes se déclenchent via `next`.

**Ajouter un mystère** : quête avec `mystery: true` et `caseId` ; cas correspondant dans
`cases.json` (`questId` = id de la quête, 3 `clues`, 3 `suspects`, `correct` = index du
coupable, `success`/`fail`, `money`/`reputation`, éventuellement `clue` global +
`cluePointsTo`/`clueExonerates` en ids de résidents).

## 8. Garde-fous (tests)

- `tests/QuestSchema.test.ts` — applique ce contrat à toutes les quêtes + quêtes générées
  + liens `cases.json` (clés inconnues, enums, ids, sprites, références).
- `tests/QuestData.test.ts` — valide le contenu : 20 quêtes par résident (10 `involves` +
  2 arcs × 5), arcs chaînés, `building.json` complet, 3 choix valides.
- `tests/GameData.test.ts` — cohérence globale des JSON (résidents, cas, sprites).
