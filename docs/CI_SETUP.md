# CI — build APK automatique intégré au repo

Le workflow `.github/workflows/build-apk.yml` build l'APK à chaque push (branche `main` ou `vibe/**`)
et l'intègre **directement dans les fichiers du repo** : `releases/concierge-latest.apk`.

## Prérequis (à faire une seule fois, côté GitHub)

Crée 3 secrets dans **Settings → Secrets and variables → Actions** du repo ( jamais commités ) :

| Secret | Contenu |
|---|---|
| `UNITY_LICENSE` | Contenu du fichier de licence Unity (`.ulf`) ou la chaîne de licence Serial |
| `UNITY_EMAIL` | Email du compte Unity (licence Personal/Pro) |
| `UNITY_PASSWORD` | Mot de passe du compte Unity |

Sans ces secrets, le job échoue à l'activation de la licence.

## Ce que fait le pipeline

1. `game-ci/unity-builder@v4` lance Unity **6000.6.11f1** en headless et appelle `BuildScript.BuildAndroid`.
2. L'APK est publié en **artifact** du run (`concierge-apk`, conservé 30 jours).
3. L'APK est copié dans `releases/concierge-latest.apk` et **commité automatiquement** (`[skip ci]` pour éviter une boucle).

## Télécharger l'APK

- Directement dans les fichiers du repo : `releases/concierge-latest.apk` (cliquer → Download).
- Ou dans l'onglet **Actions** du run → artifact `concierge-apk`.

## Notes importantes

- L'APK est signé avec la **debug key** générée automatiquement par Unity : installable tel quel sur un téléphone (autoriser « sources inconnues »).
- Pour le store (Google Play), il faudra un keystore release — **jamais commité** (`.gitignore` bloque `*.keystore`, `*.jks`, `*.key`).
- Limite GitHub : 100 Mo max par fichier. Si l'APK dépasse, le commit auto échoue mais l'**artifact** du run reste téléchargeable (le job reste vert).
- Le repo racine est désormais un **projet Unity valide** (`ProjectSettings/ProjectVersion.txt` + `Packages/manifest.json`) : ouvrable directement dans Unity Hub 6.6.
- Le build local reste possible : menu **LeConcierge → Build Android APK** → `Builds/concierge.apk` (dossier ignoré par git).
