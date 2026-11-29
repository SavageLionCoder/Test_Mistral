import { LiveUpdate } from '@capawesome/capacitor-live-update';

/**
 * Manifeste publié par la CI dans releases/version.json :
 * - build : n° de build CI (github.run_number) = versionCode/versionName de l'APK
 * - version : sha court (compat anciens manifests, sert de bundleId de secours)
 * - bundleUrl : releases/bundle.zip (live update du contenu web)
 * - apkUrl : releases/apk/concierge-<build>.apk (la CI ne garde que les 5 derniers APK)
 * Repo privé : raw.githubusercontent.com n'est lisible qu'avec un token
 * -> voir docs/LIVE_UPDATE.md (hébergement public / relais Worker / hébergeur privé).
 * NE JAMAIS embarquer de token GitHub dans l'app (extractible de l'APK).
 */
export const UPDATE_MANIFEST_URL =
  'https://raw.githubusercontent.com/SavageLionCoder/Test_Mistral/main/releases/version.json';

export interface UpdateManifest {
  version?: string;
  build?: number;
  bundleUrl?: string;
  apkUrl?: string;
}

export interface ApkUpdateInfo {
  build: number;
  apkUrl: string;
}

const APK_SEEN_KEY = 'leconcierge.apkBuildSeen';
const APK_UPDATE_KEY = 'leconcierge.apkUpdate';

interface LiveUpdateSelfHosted {
  getCurrentBundle: () => Promise<{ bundleId: string }>;
  downloadBundle: (o: { url: string; bundleId: string }) => Promise<void>;
  setNextBundle: (o: { bundleId: string }) => Promise<void>;
}

export function trackApkUpdate(manifest: UpdateManifest): ApkUpdateInfo | null {
  if (manifest.build == null || !manifest.apkUrl) return null;
  const seen = Number(localStorage.getItem(APK_SEEN_KEY) ?? '0');
  let info: ApkUpdateInfo | null = null;
  if (manifest.build > seen) {
    info = { build: manifest.build, apkUrl: manifest.apkUrl };
    localStorage.setItem(APK_UPDATE_KEY, JSON.stringify(info));
  }
  localStorage.setItem(APK_SEEN_KEY, String(manifest.build));
  return info;
}

export function getApkUpdate(): ApkUpdateInfo | null {
  const raw = localStorage.getItem(APK_UPDATE_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as ApkUpdateInfo;
  } catch {
    return null;
  }
}

export async function initLiveUpdate(): Promise<ApkUpdateInfo | null> {
  let manifest: UpdateManifest | null = null;
  try {
    const res = await fetch(UPDATE_MANIFEST_URL, { cache: 'no-store' });
    if (res.ok) manifest = (await res.json()) as UpdateManifest;
  } catch (e) {
    console.warn('[live-update] manifeste indisponible (offline / URL privée) :', e);
  }
  if (!manifest || !manifest.bundleUrl) return null;

  const apkUpdate = trackApkUpdate(manifest);

  try {
    await LiveUpdate.ready();
    const version = manifest.build != null ? 'build-' + manifest.build : manifest.version;
    if (!version) return apkUpdate;
    const lu = LiveUpdate as unknown as LiveUpdateSelfHosted;
    const current = await lu.getCurrentBundle();
    if (current.bundleId === version) return apkUpdate;
    await lu.downloadBundle({ url: manifest.bundleUrl, bundleId: version });
    await lu.setNextBundle({ bundleId: version });
    console.log('[live-update] bundle', version, 'téléchargé, appliqué au prochain lancement');
  } catch (e) {
    console.warn('[live-update] indisponible (web / offline) :', e);
  }
  return apkUpdate;
}
