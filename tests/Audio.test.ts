import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';

function memStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    }
  } as Storage;
}

function mockAudioContext(opts: { state?: string; throwOnCreate?: boolean } = {}) {
  const created: any[] = [];
  class MockAudioContext {
    state = opts.state ?? 'running';
    currentTime = 0;
    destination = {};
    resume = vi.fn(async () => {
      this.state = 'running';
    });
    createOscillator() {
      return { type: '', frequency: { value: 0 }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
    }
    createGain() {
      return {
        gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn()
      };
    }
    constructor() {
      if (opts.throwOnCreate) throw new Error('no audio');
      created.push(this);
    }
  }
  vi.stubGlobal('AudioContext', MockAudioContext);
  return created;
}

beforeEach(() => {
  vi.stubGlobal('localStorage', memStorage());
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('audio (sfx synthétisés + haptique)', () => {
  it('sfx.* créent des oscillateurs (contexte running) sans lever', async () => {
    mockAudioContext();
    const { sfx, setSfxEnabled } = await import('../src/audio');
    setSfxEnabled(true);
    for (const k of ['tap', 'newQuest', 'clue', 'success', 'win', 'error', 'gameover'] as const) {
      expect(() => sfx[k]()).not.toThrow();
    }
  });

  it('contexte suspendu => resume() appelé', async () => {
    const created = mockAudioContext({ state: 'suspended' });
    const { sfx } = await import('../src/audio');
    sfx.tap();
    expect(created.length).toBe(1);
    expect(created[0].resume).toHaveBeenCalled();
  });

  it('setSfxEnabled(false) : aucun AudioContext créé, sfx no-op', async () => {
    const created = mockAudioContext();
    const { sfx, setSfxEnabled } = await import('../src/audio');
    setSfxEnabled(false);
    sfx.tap();
    sfx.win();
    expect(created.length).toBe(0);
  });

  it('AudioContext indisponible (constructeur qui lève) : sfx no-op sans erreur', async () => {
    mockAudioContext({ throwOnCreate: true });
    const { sfx } = await import('../src/audio');
    expect(() => sfx.error()).not.toThrow();
  });

  it('haptic : vibre si réglage haptics actif + navigator.vibrate présent ; sinon no-op sûr', async () => {
    const vibrate = vi.fn();
    vi.stubGlobal('navigator', { vibrate });
    const { haptic } = await import('../src/audio');
    haptic(10);
    expect(vibrate).toHaveBeenCalledWith(10);
    haptic([40, 40]);
    expect(vibrate).toHaveBeenCalledWith([40, 40]);
    // haptics désactivés dans les réglages => pas de vibration
    localStorage.setItem('leconcierge_settings', JSON.stringify({ sfx: true, haptics: false, textSize: 'M', reducedMotion: false }));
    haptic(10);
    expect(vibrate).toHaveBeenCalledTimes(2);
    // sans navigator.vibrate => pas d'erreur
    vi.stubGlobal('navigator', {});
    expect(() => haptic(10)).not.toThrow();
  });
});
