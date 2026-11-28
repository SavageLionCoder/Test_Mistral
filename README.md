# Test_Mistral — Le Concierge (Three.js / Vite / TypeScript)

Jeu de gestion 3D « Le Concierge » : vous gérez un immeuble résidentiel en maquette 3D cutaway
(doléances des voisins, jauges argent/réputation/suspicion, mode enquête sur les mystères).

Stack : **Three.js (WebGL) + Vite + TypeScript** ; APK Android via **Capacitor**.

- Doc complète (décisions + impacts) : [docs/LE_CONCIERGE.md](docs/LE_CONCIERGE.md)
- CI (web + APK auto dans `releases/`) : [docs/CI_SETUP.md](docs/CI_SETUP.md)
- Textures (14 PNG dans `public/sprites/`) : [docs/SPRITES.md](docs/SPRITES.md)

## Quickstart

```bash
npm install
npm run dev     # Vite hot reload -> http://localhost:5173
npm test        # Vitest
npm run build   # tsc + vite build -> dist/
```

## APK Android

```bash
npm run build
npx cap add android
npx cap sync android
# ouvrir android/ dans Android Studio -> Build APK (debug key auto)
```

En CI (repo privé) : le workflow `.github/workflows/web.yml` build `dist/` + l'APK debug
et commit automatiquement dans **`releases/`** : `concierge-latest.apk` + `bundle.zip` +
`version.json` (plus artifacts). Aucun secret requis. Keystore release : local uniquement, jamais commité.

## Mise à jour auto de l'app (live update)

L'app vérifie `releases/version.json` au démarrage et applique le nouveau `bundle.zip`
au prochain lancement (plugin `@capawesome/capacitor-live-update`, rollback auto).
Déploiement = un push sur `main`. Détails & hébergement (repo privé) : [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md).

## Boucle MVP

Quête toutes les 8 s → carte en bas → 3 choix → jauges → sauvegarde localStorage.
Quête mystère (colis volé) → enquête : zoom caméra + 3 indices + 3 suspects.
Game over si argent = 0 ou réputation = 0.
