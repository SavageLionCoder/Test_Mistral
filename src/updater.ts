import { LiveUpdate } from '@capawesome/capacitor-live-update';

/**
 * Manifeste de mise à jour publié par la CI dans releases/version.json.
 * Repo privé : raw.githubusercontent.com n'est lisible que avec un token.
 * -> voir docs/LIVE_UPDATE.md (hébergement public, relais Cloudflare Worker, ou hébergeur privé).
 * NE JAMAIS embarquer de token GitHub dans l'app (extractible de l'APK).
 */
export const UPDATE_MANIFEST_URL =
  'https://raw.githubusercontent.com/SavageLionCoder/Test_Mistral/main/releases/version.json';

export async function initLiveUpdate(): Promise<void> {
  try {
    const isReady = await LiveUpdate.ready();
    if (isReady) console.log('[live-update] bundle téléchargé, appliqué au prochain lancement');
    const result = (await LiveUpdate.sync({ updateUrl: UPDATE_MANIFEST_URL })) as unknown as {
      currentVersion?: string;
      nextVersion?: string;
    };
    if (result.nextVersion) {
      console.log('[live-update] mise à jour téléchargée, appliquée au prochain lancement :', result.nextVersion);
    }
  } catch (e) {
    console.warn('[live-update] indisponible (offline / URL privée / non configurée) :', e);
  }
}
