import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

vi.mock('@capawesome/capacitor-live-update', () => ({
  LiveUpdate: { ready: vi.fn(), getCurrentBundle: vi.fn(), downloadBundle: vi.fn(), setNextBundle: vi.fn() }
}));

import { trackApkUpdate, getApkUpdate } from '../src/updater';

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
