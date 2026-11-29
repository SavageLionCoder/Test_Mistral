# Mise à jour autonome de l'app depuis GitHub (live update)

Oui — c’est possible. L’app (Capacitor/WebView) embarque `dist/`, mais on peut lui faire
télécharger un **nouveau bundle web** depuis GitHub à chaque lancement, sans repasser par le store.

## Mécanisme en place

1. **CI** (`.github/workflows/web.yml`) : à chaque build, publie dans `releases/` (commité auto) :
   - `apk/concierge-<build>.apk` (APK debug, **version = n° de build CI** ; seuls les **5 derniers** sont conservés)
   - `bundle.zip` (le `dist/` zippé = contenu web de l’app)
   - `version.json` (manifeste : `build` = n° de build, `version` = sha court, `sha`, `builtAt`, `apkUrl` = APK du build, `bundleUrl`)
2. **App** (`src/updater.ts`, appelé depuis `main.ts` via `initLiveUpdate()`, plugin
   `@capawesome/capacitor-live-update` **v6, mode self-hosted**) : au démarrage, `fetch` de
   `UPDATE_MANIFEST_URL` (`releases/version.json` en raw GitHub, `cache: 'no-store'`) ; le bundle est
   versionné par `bundleId = "build-<n>"` (repli sur `version` = sha court), comparé à
   `getCurrentBundle().bundleId`, et si plus récent :
   `downloadBundle({ url: bundleUrl, bundleId })` + `setNextBundle({ bundleId })` →
   le bundle est appliqué **au prochain lancement** (rollback auto si crash via `LiveUpdate.ready()`).
   Note : `sync()` / `updateUrl` ne servent qu’au mode **Capawesome Cloud**, pas au self-hosted.
   Si le manifeste annonce un APK plus récent (`build` > dernier build vu, champ `apkUrl` →
   `releases/apk/concierge-<build>.apk`), l’app le signale : toast au démarrage + ligne
   « Mise à jour : build N — Télécharger l’APK » dans les réglages.

## Le point clé : rendre le manifeste lisible par l’app (repo privé)

`raw.githubusercontent.com` sur un repo **privé** exige un token. **Ne jamais embarquer de
token GitHub dans l’APK** (extractible avec apktool). 3 options :

| Option | Comment | Quand |
|---|---|---|
| A. Repo public | Rendre le repo public → `releases/version.json` + `bundle.zip` lisibles sans auth ; `UPDATE_MANIFEST_URL` fonctionne tel quel | Si le code peut être public |
| B. Relais gratuit | Un Cloudflare Worker (plan gratuit) qui proxy `releases/` en ajoutant l’auth côté serveur ; l’app n’appelle que le Worker, aucun secret embarqué | Repo privé, zéro infra |
| C. Hébergeur privé | Netlify / Vercel / Cloudflare Pages avec contrôle d’accès, ou petit VPS ; la CI upload `dist/` via API (token uniquement côté CI, jamais dans l’app) | Repo privé, besoin d’analytics/accès restreint |

Pour B : `UPDATE_MANIFEST_URL` dans `src/updater.ts` pointe alors vers `https://<worker>.workers.dev/version.json`,
qui renvoie le contenu de `releases/version.json` (avec les URLs de bundle réécrites vers le Worker).

## Procédure de déploiement d’une mise à jour

1. `git push` sur `main` (ou merge d’une PR) → la CI build et commit automatiquement
   `releases/{apk/concierge-<build>.apk, bundle.zip, version.json}` (rétention APK : 5 derniers builds).
2. Les joueurs existants : au prochain lancement de l’app, le nouveau bundle est téléchargé
   et appliqué au lancement suivant. Aucun passage store.
3. Mise à jour « lourde » (nouveau plugin natif, nouvelle permission) → repasser par l’APK/store.

## Mise à jour de l’APK (nouveau build)

Le live update ne couvre que le contenu web (`bundle.zip`) : un changement natif (plugin,
permission) nécessite un nouvel APK. Les APK étant versionnés par n° de build et seuls les 5
derniers étant gardés dans `releases/apk/`, l’app compare `build` du manifeste au dernier build
vu (localStorage `leconcierge.apkBuildSeen`, info mise à jour stockée dans `leconcierge.apkUpdate`) :
si un build plus récent existe, elle affiche un toast au démarrage et une ligne
« Mise à jour : build N — Télécharger l’APK » dans les réglages (lien `apkUrl` du manifeste).

## Règles store (à vérifier au moment de la soumission)

- **Google Play** : autorise les mises à jour de contenu web/JS (live update) tant que le
  **code natif ne change pas** ; à déclarer dans la fiche (Data safety). OK pour ce projet.
- **Apple** : interdit le code téléchargé exécutable hors review → live update non conforme sur iOS. Ici : Android only.

## Sécurité

- Aucun token/secret dans l’APK (jamais).
- Le manifeste/bundle servis en HTTPS uniquement.
- Rollback auto du plugin en cas d’échec au lancement.
