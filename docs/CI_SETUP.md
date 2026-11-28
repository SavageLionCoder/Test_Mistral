# CI — v2 (Three.js / Vite), aucun secret requis

La CI Unity (build APK headless + secrets de licence) a été **supprimée** avec le code Unity.

## CI web (à ajouter avec le code Three.js)

Workflow `.github/workflows/web.yml` prévu :

```yaml
name: Web CI
on:
  push:
    branches: [main]
  pull_request:
  workflow_dispatch:
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm }
      - run: npm install --no-audit --no-fund   # puis npm ci une fois package-lock.json commité
      - run: npm test          # Vitest
      - run: npm run build     # -> dist/
      - uses: actions/upload-artifact@v4
        with: { name: dist, path: dist/ }
```

- Repo privé : minutes décomptées, mais un run web ≈ 1–2 min → négligeable.
- Aucun secret nécessaire (plus de licence Unity).

## APK Android (optionnel, via Capacitor)

```bash
npm i @capacitor/core @capacitor/android
npx cap add android
npx cap sync android
# ouvrir android/ dans Android Studio -> build APK (debug key auto)
```

- En CI (optionnel) : runner ubuntu + Android cmdline-tools + Gradle, puis build debug APK en artifact. Pas de licence Unity.
- Keystore **release** pour le store : généré localement, **jamais commité** (`.gitignore` : `*.keystore`, `*.jks`, `*.key`, `*.pem`, `*.ulf`, `.env`).

## Distribution (repo privé)

- `dist/` n'est pas publiquement servi (pas de GitHub Pages sur repo privé) : partage privé du dossier, ou distribution via l'APK Capacitor, ou hébergement privé (Vercel/Netlify avec auth).
