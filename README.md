# Test_Mistral — Le Concierge (prototype Unity)

Prototype de jeu de gestion Android « Le Concierge » : vous gérez un immeuble résidentiel
(doléances des voisins, jauges argent/réputation/suspicion, mode enquête sur les mystères).

- Doc complète du concept et des décisions : [docs/LE_CONCIERGE.md](docs/LE_CONCIERGE.md)
- Code du prototype : `Assets/_Project/`

## Quickstart

1. Unity Hub → New Project → **Unity 6.6 (6000.6.11f1)** → template **2D (URP)**.
2. Copier le dossier `Assets/` à la racine du projet Unity.
3. Menu **LeConcierge → Setup Project** (sorting layers, réglages Android, contenu, build settings).
4. Ouvrir `Assets/_Project/Scenes/Game.unity` → **Play**.
5. Build : menu **LeConcierge → Build Android APK** → `Builds/concierge.apk`.

## Boucle MVP

Quête toutes les 8 s → carte en bas → 3 choix → jauges → auto-save JSON.
Quête mystère (colis volé) → enquête : zoom + 3 indices + 3 suspects.
Game over si argent = 0 ou réputation = 0.
