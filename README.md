# Test_Mistral — Le Concierge (prototype Unity 6.6)

Prototype de jeu de gestion Android « Le Concierge » : vous gérez un immeuble résidentiel
(doléances des voisins, jauges argent/réputation/suspicion, mode enquête sur les mystères).

**Ce repo racine est directement un projet Unity** (ouvrable dans Unity Hub 6.6 / 6000.6.11f1).

- Doc concept & décisions : [docs/LE_CONCIERGE.md](docs/LE_CONCIERGE.md)
- CI APK (build auto + `releases/concierge-latest.apk`) : [docs/CI_SETUP.md](docs/CI_SETUP.md)
- Sprites IA à intégrer : [docs/SPRITES.md](docs/SPRITES.md)

## Quickstart

1. Unity Hub → Add → ce dossier → ouvrir avec **6000.6.11f1**.
2. Menu **LeConcierge → Setup Project**.
3. Ouvrir `Assets/_Project/Scenes/Game.unity` → **Play**.
4. Build APK local : **LeConcierge → Build Android APK** → `Builds/concierge.apk`.
   Build APK auto dans le repo : push sur `main`/`vibe/**` → `releases/concierge-latest.apk`.

## Boucle MVP

Quête toutes les 8 s → carte en bas → 3 choix → jauges → auto-save JSON.
Quête mystère (colis volé) → enquête : zoom + 3 indices + 3 suspects.
Game over si argent = 0 ou réputation = 0.
