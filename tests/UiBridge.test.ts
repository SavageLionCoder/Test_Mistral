import { describe, it, expect, vi } from 'vitest';
import { uiBridge, callBridge } from '../src/ui/UiBridge';

describe('UiBridge.callBridge', () => {
  it('sans handler enregistré : retourne undefined sans lever', () => {
    expect(callBridge('toast', 'x')).toBeUndefined();
    expect(callBridge('flash', '#fff')).toBeUndefined();
  });

  it('avec handler enregistré : délègue et retourne la valeur', () => {
    const fn = vi.fn((msg: string) => 'ok:' + msg);
    uiBridge.toast = fn;
    expect(callBridge('toast', 'hello')).toBe('ok:hello');
    expect(fn).toHaveBeenCalledWith('hello');
    delete uiBridge.toast;
  });
});
