# Le Concierge — doc de synthèse du projet

Jeu de gestion/simulation sur Android, développé en Unity avec un workflow IA (code généré par IA, itérations rapides en Play Mode).

## 1. Vision

Tu es le **concierge d'un immeuble résidentiel**. Les voisins viennent te voir avec des problèmes du quotidien ; tes choix modifient trois jauges (argent du syndic, réputation, suspicion). Certaines doléances sont des **mystères** résolubles en mode **enquête**. Ton comique, ton léger, immeuble banal.

Un seul immeuble est actif et gérable à la fois. D'autres immeubles pourront être débloqués plus tard (par réputation ou argent) — toujours un seul en jeu à la fois.

## 2. Les 10 décisions validées

| # | Sujet | Choix retenu |
|---|---|---|
| 1 | Moteur | **Unity 6.6 (6000.6.11f1)**, template **2D (URP)**, projet créé neuf (skip du domain reload en Play Mode pour itérations IA instantanées) |
| 2 | Scope du prototype | MVP jouable : 6 appartements, 5 quêtes, 1 cas d'enquête, 3 jauges, avec le niveau de design de la capture générée |
| 3 | Visuels du MVP | Sprites générés par IA image (le prototype code embarque des placeholders procéduraux en attendant) |
| 4 | Rythme | **Temps réel avec pause auto** à l'ouverture d'une carte (Time.timeScale = 0) |
| 5 | Enquête dans le MVP | **Oui, 1 cas complet** : zoom caméra, 3 indices cliquables, 3 suspects, effets sur les jauges |
| 6 | Immeuble | **6 appartements en grille 2×3** |
| 7 | Fin de partie | **Game over si réputation = 0 OU argent = 0**, avec écran de score (jours tenus, quêtes résolues) |
| 8 | Thème / ton | Résidentiel banal, **comédie légère** ; autres immeubles débloquables plus tard (un seul actif) |
| 9 | Sauvegarde | **Auto JSON local à chaque action** (`Application.persistentDataPath`) |
| 10 | Monétisation | **Démo gratuite + déblocage payant du jeu complet** → flag `GameConfig.IsFullVersion`, contenu verrouillé avec bouton « Débloquer le jeu complet » |

## 3. Concept visuel

- Représentation : **2D cartoon flat**, immeuble vu **en coupe (dollhouse)**, style « papier découpé » avec parallax léger. Portrait 9:16, référence 1080×1920.
- **Un seul immeuble jouable** (net, coloré, cliquable) ; l'arrière-plan (ciel, rue, silhouettes sans fenêtres, désaturées) est purement décoratif et non interactif.
- Voir la capture générée : immeuble en coupe, HUD haut (3 jauges + pause/vitesse/loupe), loge du concierge en bas avec file de cartes, mode enquête à droite (zoom + indices lumineux + ficelles rouges + suspects).

### Calques (Sorting Layers, ordre exact)

`Background(0) < BuildingBack(10) < Rooms(20) < Furniture(30) < Characters(40) < Markers(50) < FX(60) < Investigation(70) < Lighting(80) < UI(90)`

### Signaux d'incident

- Barre de criticité sous chaque appartement (vert → rouge), icône flottante au-dessus (calque `Markers`), particules (calque `FX`), bulle d'humeur du PNJ.
- Mode enquête : calque `Investigation`, le temps s'arrête, zoom caméra sur l'appartement, indices surlignés cliquables, choix parmi 3 suspects.

## 4. Plan d'implantation

### Écran (portrait 1080×1920)

- Haut (~110 px) : 3 jauges (💰 argent, ⭐ réputation, 👁 suspicion) + boutons pause / vitesse x1-x2 / loupe.
- Centre : l'immeuble 2×3, appartements cliquables.
- Bas (~320 px) : loge du concierge + file horizontale de cartes de doléances (tap → bottom sheet avec 3 choix).
- Overlays : bottom sheet de quête, enquête plein écran, game over centré, toast de résultat.

### Arborescence projet

```
Assets/_Project/
  Scenes/Game.unity                 (1 GameObject "Bootstrap", tout est construit au runtime)
  Scripts/
    GameBootstrap.cs                (point d'entrée : construit monde + UI + managers)
    Core/    GameConfig, GameRules (logique pure testable), GameManager, SaveSystem, TimeSystem
    Data/    ResidentData, QuestData, InvestigationCaseData, BuildingData  (ScriptableObjects)
    World/   Building, Apartment, Resident
    Systems/ QuestSystem, IncidentSystem, InvestigationController
    UI/      UIBuilder, UIManager, Hud, QuestQueueUI, QuestCardUI, QuestSheet, InvestigationUI, GameOverUI
    Utils/   CameraController, ProceduralSprite
  Editor/  SetupProject.cs (MenuItem "LeConcierge/Setup Project"), BuildScript.cs (build APK)
  Resources/Content/                (SO générés par SetupProject, chargés via Resources.Load)
  Tests/EditMode/                   (tests NUnit de GameRules + asmdef)
```

## 5. Stack technique (Unity 6.6)

- Template **2D (URP)** ; API modernes uniquement (`FindFirstObjectByType<T>()`), code « LTS-friendly » pour faciliter la future migration 6.7 LTS.
- **TextMeshPro** intégré à uGUI en Unity 6 (`TMPro.TextMeshProUGUI`), aucun package à installer.
- **Input System actif par défaut** : EventSystem avec `InputSystemUIInputModule` ; interactions uniquement via `Button` et `IPointerClickHandler` (aucun appel legacy `Input.*`).
- Teinte jour/nuit = sprite plein écran à alpha variable (pas de Light2D URP) → aucune dépendance à la config URP.
- Placeholder art : `ProceduralSprite` génère des sprites colorés au runtime (`Sprite.Create`) ; les vrais sprites IA se branchent ensuite dans les champs `Sprite`.
- Android : portrait verrouillé, minSdk 24, ARM64, backend **Mono** pour des builds MVP rapides (IL2CPP plus tard), résolution par défaut 1080×1920.
- Caméra orthographique, `Screen.orientation = Portrait`, `Screen.sleepTimeout = NeverSleep`.
- Tri des couches écrit dans `ProjectSettings/TagManager.asset` par `SetupProject`.
- **Règle éditeur** : Edit → Project Settings → Editor → Enter Play Mode Options, désactiver « Reload Domain » et « Reload Scene » (défaut sur projet neuf 6.6) pour des itérations IA quasi instantanées.

## 6. Boucle de jeu (MVP)

1. Une quête arrive toutes les 8 s dans la file (max 5), avec marqueur sur l'appartement du voisin.
2. Tap carte → pause auto → bottom sheet → 3 choix (deltas 💰/⭐/👁 + texte de résultat).
3. Quête mystère → bouton « Lancer l'enquête » → zoom + pause → 3 indices → 3 suspects → résolution (bonne/mauvaise accusation).
4. La criticité d'une quête non traitée monte ; à 100 % elle s'auto-résout négativement.
5. Auto-save JSON après chaque action. Game over si 💰=0 ou ⭐=0 → écran de score → restart.
6. 1 jour = 180 s réelles ; cycle jour/nuit + météo (pluie) en overlay.

## 7. Contenu MVP (français, comédie légère)

- Immeuble « Les Lilas », 6 voisins : Mme Dubois, Lucas l'étudiant, les Martin, Karim, Mamie du 3B, le couple du 1A.
- 5 quêtes : fuite d'eau, **colis volé (mystère)**, dispute de voisins, chat perdu, facture impayée.
- 1 cas d'enquête « colis volé » : 3 indices (empreinte, caméra éteinte 2h-3h, gardien), 3 suspects (voisin du 2A, **livreur (correct)**, le concierge lui-même).

## 8. Monétisation

Modèle **démo + déblocage** : `GameConfig.IsFullVersion = false` en démo (1 immeuble, contenu limité), bouton « Débloquer le jeu complet » sur le contenu verrouillé. Zéro pub, zéro pay-to-win.

## 9. Roadmap après le prototype

1. Remplacer les placeholders par les sprites IA (immeuble, PNJ, icônes, UI, enquête).
2. Autres immeubles débloquables (réputation/argent) via `BuildingData` — un seul actif à la fois.
3. Mur de liège d'enquête (ficelles drag & drop), plus de cas.
4. Audio, animations, tutoriel, localisations FR/EN.
5. Build release : IL2CPP, signing, store listing. Migration vers Unity 6.7 LTS à sa sortie.

## 10. Lancer le prototype

Le repo racine est un **projet Unity valide** (ProjectSettings + Packages commités) :

1. Unity Hub → **Add** → sélectionner le dossier du repo → il s'ouvre avec Unity 6.6 (6000.6.11f1).
2. Menu **LeConcierge → Setup Project** (sorting layers, réglages Android, contenu SO dans `Resources/Content`, scène en Build Settings).
3. Ouvrir `Assets/_Project/Scenes/Game.unity` → **Play**.
4. Build local : menu **LeConcierge → Build Android APK** → `Builds/concierge.apk`.

## 11. APK directement dans le repo (CI)

Voir [CI_SETUP.md](CI_SETUP.md) : le workflow `.github/workflows/build-apk.yml` build l'APK en headless
(Unity 6000.6.11f1) à chaque push et le commit automatiquement dans **`releases/concierge-latest.apk`**,
plus un artifact téléchargeable. Secrets requis côté GitHub : `UNITY_LICENSE`, `UNITY_EMAIL`, `UNITY_PASSWORD`.
APK signé debug key (installable tel quel) ; keystore release jamais commité.

## 12. Sprites IA

Voir [SPRITES.md](SPRITES.md) : 14 assets (fond, façade, logo, 5 markers, 6 portraits) à déposer dans
`Assets/_Project/Resources/Sprites/` puis menu **LeConcierge → Fix Sprite Importers**.
Sans sprites, le jeu tourne avec des placeholders procéduraux (`ArtLoader` fallback).

## 13. Risques / notes

- Support de Unity 6.6 court (6.7 LTS imminente) : le code 2D/uGUI/SO est stable, la migration sera triviale ; re-tester le build Android après upgrade.
- Ne jamais commiter de keystore, `local.properties`, licences ou secrets Android.
