import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('@capawesome/capacitor-live-update', () => ({
  LiveUpdate: { ready: vi.fn(), getCurrentBundle: vi.fn(), downloadBundle: vi.fn(), setNextBundle: vi.fn() }
}));

import { trackApkUpdate, getApkUpdate, initLiveUpdate } from '../src/updater';
import { LiveUpdate } from '@capawesome/capacitor-live-update';

const lu = LiveUpdate as unknown as {
  ready: ReturnType<typeof vi.fn>;
  getCurrentBundle: ReturnType<typeof vi.fn>;
  downloadBundle: ReturnType<typeof vi.fn>;
  setNextBundle: ReturnType<typeof vi.fn>;
};

beforeEach(() => {
  const store = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear()
  });
});
afterEach(() => vi.unstubAllGlobals());

describe('Live update (détection d’un nouvel APK publié)', () => {
  it('nouveau build -> info retournée, build vu enregistré, update persistée', () => {
    const info = trackApkUpdate({ build: 25, apkUrl: 'releases/apk/concierge-25.apk' });
    expect(info).toEqual({ build: 25, apkUrl: 'releases/apk/concierge-25.apk' });
    expect(localStorage.getItem('leconcierge.apkBuildSeen')).toBe('25');
    expect(getApkUpdate()).toEqual(info);
  });

  it('même build ou build plus ancien -> null (pas de toast répété)', () => {
    trackApkUpdate({ build: 25, apkUrl: 'u' });
    expect(trackApkUpdate({ build: 25, apkUrl: 'u' })).toBeNull();
    expect(trackApkUpdate({ build: 24, apkUrl: 'u' })).toBeNull();
    expect(getApkUpdate()).toEqual({ build: 25, apkUrl: 'u' });
  });

  it('sans apkUrl ou sans build -> null, et le build n’est pas marqué comme vu', () => {
    expect(trackApkUpdate({ build: 30 })).toBeNull();
    expect(localStorage.getItem('leconcierge.apkBuildSeen')).toBeNull();
    expect(trackApkUpdate({ apkUrl: 'u' })).toBeNull();
    expect(trackApkUpdate({})).toBeNull();
    expect(localStorage.getItem('leconcierge.apkBuildSeen')).toBeNull();
  });

  it('getApkUpdate : null si rien, null si JSON corrompu', () => {
    expect(getApkUpdate()).toBeNull();
    localStorage.setItem('leconcierge.apkUpdate', '{bad');
    expect(getApkUpdate()).toBeNull();
  });
});

describe('initLiveUpdate (manifeste + bundle live update)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => vi.unstubAllGlobals());

  const manifestFetch = (manifest: unknown) =>
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => manifest })));

  it('fetch en échec (offline) => null, aucun appel LiveUpdate', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
    lu.ready.mockResolvedValue(undefined);
    await expect(initLiveUpdate()).resolves.toBeNull();
    expect(lu.ready).not.toHaveBeenCalled();
  });

  it('réponse non-ok ou manifeste sans bundleUrl => null', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false })));
    await expect(initLiveUpdate()).resolves.toBeNull();
    manifestFetch({ build: 40, apkUrl: 'a' }); // sans bundleUrl
    await expect(initLiveUpdate()).resolves.toBeNull();
  });

  it('bundle déjà à jour => aucun téléchargement, mais APK tracké', async () => {
    manifestFetch({ build: 40, bundleUrl: 'releases/bundle.zip', apkUrl: 'releases/apk/concierge-40.apk' });
    lu.ready.mockResolvedValue(undefined);
    lu.getCurrentBundle.mockResolvedValue({ bundleId: 'build-40' });
    const out = await initLiveUpdate();
    expect(out).toEqual({ build: 40, apkUrl: 'releases/apk/concierge-40.apk' });
    expect(lu.downloadBundle).not.toHaveBeenCalled();
    expect(lu.setNextBundle).not.toHaveBeenCalled();
  });

  it('nouveau bundle => downloadBundle + setNextBundle avec le bundleId build-<n>', async () => {
    manifestFetch({ build: 41, bundleUrl: 'releases/bundle.zip', apkUrl: 'a41' });
    lu.ready.mockResolvedValue(undefined);
    lu.getCurrentBundle.mockResolvedValue({ bundleId: 'build-40' });
    lu.downloadBundle.mockResolvedValue(undefined);
    lu.setNextBundle.mockResolvedValue(undefined);
    const out = await initLiveUpdate();
    expect(out).toEqual({ build: 41, apkUrl: 'a41' });
    expect(lu.downloadBundle).toHaveBeenCalledWith({ url: 'releases/bundle.zip', bundleId: 'build-41' });
    expect(lu.setNextBundle).toHaveBeenCalledWith({ bundleId: 'build-41' });
  });

  it('LiveUpdate indisponible (web) : ready() lève => catch, retourne quand même l’info APK', async () => {
    manifestFetch({ build: 42, bundleUrl: 'u', apkUrl: 'a42' });
    lu.ready.mockRejectedValue(new Error('web'));
    await expect(initLiveUpdate()).resolves.toEqual({ build: 42, apkUrl: 'a42' });
  });

  it('manifeste ancien format (version seule, sans build) : bundleId = version, pas d’info APK', async () => {
    manifestFetch({ version: 'abc123', bundleUrl: 'u' });
    lu.ready.mockResolvedValue(undefined);
    lu.getCurrentBundle.mockResolvedValue({ bundleId: 'abc123' });
    await expect(initLiveUpdate()).resolves.toBeNull();
    expect(lu.downloadBundle).not.toHaveBeenCalled();
    lu.getCurrentBundle.mockResolvedValue({ bundleId: 'old' });
    lu.downloadBundle.mockResolvedValue(undefined);
    lu.setNextBundle.mockResolvedValue(undefined);
    await expect(initLiveUpdate()).resolves.toBeNull();
    expect(lu.downloadBundle).toHaveBeenCalledWith({ url: 'u', bundleId: 'abc123' });
  });
});
