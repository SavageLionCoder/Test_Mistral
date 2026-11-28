# Test_Mistral — Le Concierge (v2 — Three.js / Vite / TypeScript)

Jeu de gestion 3D « Le Concierge » : vous gérez un immeuble résidentiel en maquette 3D
(doléances des voisins, jauges argent/réputation/suspicion, mode enquête sur les mystères).

Stack : **Three.js (WebGL) + Vite + TypeScript** ; APK Android optionnel via **Capacitor**.
(La v1 Unity a été supprimée — voir l'historique git.)

- Doc complète (décisions + impacts Three.js) : [docs/LE_CONCIERGE.md](docs/LE_CONCIERGE.md)
- CI (web, sans secret / APK Capacitor) : [docs/CI_SETUP.md](docs/CI_SETUP.md)
- Textures : [docs/SPRITES.md](docs/SPRITES.md) — 14 PNG dans `public/sprites/`

## Quickstart (dès que le code src/ sera généré)

```bash
npm install
npm run dev     # Vite, hot reload
npm test        # Vitest
npm run build   # -> dist/
```

APK Android : `npx cap add android` puis Android Studio (voir docs/CI_SETUP.md).
