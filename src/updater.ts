import { LiveUpdate } from '@capawesome/capacitor-live-update';

/**
 * Manifeste de mise à jour publié par la CI dans releases/version.json
 * (champs: version = sha court, bundleUrl = releases/bundle.zip).
 * Repo privé : raw.githubusercontent.com n'est lisible qu'avec un token
 * -> voir docs/LIVE_UPDATE.md (hébergement public / relais Worker / hébergeur privé).
 * NE JAMAIS embarquer de token GitHub dans l'app (extractible de l'APK).
 */
export const UPDATE_MANIFEST_URL =
  'https://raw.githubusercontent.com/SavageLionCoder/Test_Mistral/main/releases/version.json';

interface UpdateManifest {
  version: string;
  bundleUrl: string;
}

interface LiveUpdateSelfHosted {
  getCurrentBundle: () => Promise<{ bundleId: string }>;
  downloadBundle: (o: { url: string; bundleId: string }) => Promise<void>;
  setNextBundle: (o: { bundleId: string }) => Promise<void>;
}

export async function initLiveUpdate(): Promise<void> {
  try {
    // rollback automatique si le bundle précédent a crashé au lancement
    await LiveUpdate.ready();

    const res = await fetch(UPDATE_MANIFEST_URL, { cache: 'no-store' });
    if (!res.ok) return;
    const manifest = (await res.json()) as UpdateManifest;
    if (!manifest.version || !manifest.bundleUrl) return;

    const lu = LiveUpdate as unknown as LiveUpdateSelfHosted;
    const current = await lu.getCurrentBundle();
    if (current.bundleId === manifest.version) return; // déjà à jour

    await lu.downloadBundle({ url: manifest.bundleUrl, bundleId: manifest.version });
    await lu.setNextBundle({ bundleId: manifest.version });
    console.log('[live-update] bundle', manifest.version, 'téléchargé, appliqué au prochain lancement');
  } catch (e) {
    console.warn('[live-update] indisponible (offline / URL privée) :', e);
  }
}
