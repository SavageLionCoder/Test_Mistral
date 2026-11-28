# Mise à jour autonome de l'app depuis GitHub (live update)

Oui — c’est possible. L’app (Capacitor/WebView) embarque `dist/`, mais on peut lui faire
télécharger un **nouveau bundle web** depuis GitHub à chaque lancement, sans repasser par le store.

## Mécanisme en place

1. **CI** (`.github/workflows/web.yml`) : à chaque build, publie dans `releases/` (commité auto) :
   - `concierge-latest.apk` (APK debug, installable manuellement)
   - `bundle.zip` (le `dist/` zippé = contenu web de l’app)
   - `version.json` (manifeste : version = sha court, urls du bundle et de l’APK)
2. **App** (`src/updater.ts`, plugin `@capawesome/capacitor-live-update`, mode self-hosted) :
   au démarrage, `LiveUpdate.ready()` (rollback auto si crash), puis fetch du manifeste
   `version.json`, comparaison avec `getCurrentBundle()`, et si plus récent :
   `downloadBundle({ url: bundleUrl, bundleId: version })` + `setNextBundle(...)` →
   le bundle est appliqué **au prochain lancement**.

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
   `releases/{concierge-latest.apk, bundle.zip, version.json}`.
2. Les joueurs existants : au prochain lancement de l’app, le nouveau bundle est téléchargé
   et appliqué au lancement suivant. Aucun passage store.
3. Mise à jour « lourde » (nouveau plugin natif, nouvelle permission) → repasser par l’APK/store.

## Règles store (à vérifier au moment de la soumission)

- **Google Play** : autorise les mises à jour de contenu web/JS (live update) tant que le
  **code natif ne change pas** ; à déclarer dans la fiche (Data safety). OK pour ce projet.
- **Apple** : interdit le code téléchargé exécutable hors review → live update non conforme sur iOS. Ici : Android only.

## Sécurité

- Aucun token/secret dans l’APK (jamais).
- Le manifeste/bundle servis en HTTPS uniquement.
- Rollback auto du plugin en cas d’échec au lancement.
