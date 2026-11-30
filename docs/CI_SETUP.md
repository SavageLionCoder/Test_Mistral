# CI — Web + APK auto (Three.js / Vite / Capacitor), aucun secret requis

La CI Unity (build APK headless + secrets de licence) a été **supprimée** avec le code Unity.
La CI actuelle est un seul workflow : [`.github/workflows/web.yml`](../.github/workflows/web.yml).

## Déclencheurs

```yaml
on:
  push:
    branches: [main]
    paths-ignore: ['docs/**', '*.md', 'tools/**', 'public/sprites/**']
  pull_request:
    paths-ignore: ['docs/**', '*.md', 'tools/**', 'public/sprites/**']
  workflow_dispatch:
```

Un changement purement documentaire (ce fichier, le README, les sprites, les outils) ne lance **pas** la CI.
Sur une PR, `paths-ignore` s'applique aussi : seules les PR qui touchent au code déclenchent un run.

## Permissions

```yaml
permissions:
  contents: write
```

`contents: write` sert uniquement à la dernière étape (commit + push de l'APK dans `releases/`).
**Aucun secret** n'est utilisé : plus de licence Unity depuis le passage à Three.js.

## Job unique `build` (runner `ubuntu-latest`)

| # | Étape | Détail |
|---|---|---|
| 1 | Checkout | `actions/checkout@v4` |
| 2 | Node 20 | `actions/setup-node@v4` (`node-version: 20`, **pas de cache npm** : `package-lock.json` est volontairement ignoré, voir `.gitignore`) |
| 3 | Java 17 | `actions/setup-java@v4` (Temurin) — requis par Gradle pour l'APK |
| 4 | Android SDK | SDK **déjà préinstallé** sur `ubuntu-latest` (`$ANDROID_HOME`) : acceptation des licences + `sdkmanager "platforms;android-34" "build-tools;34.0.0" "platform-tools"` |
| 5 | `npm install` | `npm install --no-audit --no-fund` (pas `npm ci` : le lockfile est volontairement non commité, ignoré dans `.gitignore` ; pour le commiter un jour, faire un `npm install` local puis repasser à `npm ci`) |
| 6 | Tests | `npm test` → `vitest run` (logique pure, ex. `GameRules`) — **échec = build stoppé** |
| 7 | Build web | `npm run build` → `tsc --noEmit && vite build` → `dist/` statique (~quelques centaines de Ko, three tree-shaken) |
| 8 | Artifact `dist-web` | `actions/upload-artifact@v4` sur `dist/` |
| 9 | Projet Android | `npx cap add android` + `npx cap sync android` + `node tools/android-edge-to-edge.mjs` (patch idempotent du thème généré : barres système transparentes + cutout `shortEdges`, pour un rendu plein écran edge-to-edge ; les marges haut = safe-area sont gérées en CSS) + `sdk.dir=$ANDROID_HOME` dans `android/local.properties` |
| 10 | APK debug versionné | bloc `android { defaultConfig { versionCode/versionName depuis APK_VERSION_CODE/APK_VERSION_NAME } }` ajouté à `app/build.gradle`, puis `APK_VERSION_CODE=$BUILD_NUM APK_VERSION_NAME=$BUILD_NUM ./gradlew assembleDebug` avec `BUILD_NUM = github.run_number` → **version de l'APK = n° de build**, `android/app/build/outputs/apk/debug/app-debug.apk` (debug key auto, keystore release **jamais commité**) |
| 11 | Artifact `concierge-apk` | `actions/upload-artifact@v4`, rétention 30 jours |
| 12 | Livrables `releases/` | copie de l'APK vers `releases/apk/concierge-<build>.apk` + suppression de l'ancien `releases/concierge-latest.apk`, **rétention : seuls les 5 derniers numéros de build sont gardés** (`sort -n` + `head -n -5` puis `git rm`), `releases/bundle.zip` (le `dist/` zippé), `releases/version.json` (`version` = sha court, `build` = n° de build, `sha`, `builtAt`, `bundleUrl`, `apkUrl` vers raw.githubusercontent.com) |
| 13 | Commit auto des livrables | étape **`continue-on-error: true`** (non bloquante) ; commit `chore: livrables auto (APK build <n> + live-update) <sha> [skip ci]`, puis `git fetch` + `rebase` sur `origin/<branche>` et `git push origin HEAD:<branche>` |

Durée totale visée : ~2–5 min (contre ~10–25 min pour l'ancienne CI Unity headless).

Notes sur l'étape 13 :

- `continue-on-error: true` : si le `rebase` échoue (deux runs parallèles veulent commiter le même APK binaire), le build reste vert et l'APK reste disponible en artifact `concierge-apk`.
- Le `[skip ci]` dans le message évite une boucle infinie (le push de l'APK ne redéclenche pas la CI).
- Le `fetch` + `rebase` avant le push évite les rejets quand plusieurs PR buildent en parallèle.
- Sur une PR, l'APK est pushé sur la **branche head de la PR** (`github.head_ref`), pas sur `main`.
- Si l'APK est identique au précédent, le commit est vide (`|| echo "Rien à commiter"`) et aucun push n'a lieu.
- `*.apk` est dans `.gitignore`, avec une exception `!releases/apk/*.apk` pour autoriser les APK versionnés committés par la CI (rétention 5 derniers gérée par le workflow).

## Où récupérer les builds

- **APK** : `releases/apk/concierge-<build>.apk` commités dans le repo (**5 derniers conservés** ;
  le build courant est donné par les champs `build` + `apkUrl` de [`releases/version.json`](../releases/version.json)),
  ou artifact `concierge-apk` du run (30 jours).
- **Bundle web (live update)** : `releases/bundle.zip` + manifeste `version.json` — voir [LIVE_UPDATE.md](LIVE_UPDATE.md).
- **Site web** : artifact `dist-web` du run. Le repo étant privé, pas de GitHub Pages public :
  partage privé du `dist/`, de l'APK, ou hébergement privé (Vercel/Netlify avec auth).

## Lancer la CI à la main

Onglet **Actions** → workflow « Web CI + APK (commit dans releases/) » → **Run workflow** (`workflow_dispatch`).

## Keystore release (hors CI)

Pour publier sur le Play Store plus tard : keystore généré **localement**, jamais commité
(`.gitignore` : `*.keystore`, `*.jks`, `*.key`, `*.pem`, `*.ulf`, `.env`, `local.properties`, `keystore.properties`).
