// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { BalanceLogger } from '../src/core/BalanceLogger';
import { GameManager } from '../src/core/GameManager';
import { UI } from '../src/ui/UI';
import { TitleScreen } from '../src/ui/TitleScreen';
import type { UICallbacks } from '../src/ui/viewModels';

function makeCallbacks(onToggleBalanceLog = vi.fn()): UICallbacks {
  return {
    onChoice: vi.fn(), onInvestigate: vi.fn(), onDismissSheet: vi.fn(), onSuspect: vi.fn(), onClue: vi.fn(),
    onSpeed: vi.fn(), onMagnifier: vi.fn(), onRestart: vi.fn(), onQuitToTitle: vi.fn(), onResume: vi.fn(),
    onPauseMenuOpen: vi.fn(), onSettingsChanged: vi.fn(), onConcierge: vi.fn(), onPostpone: vi.fn(),
    onContractChoose: vi.fn(), onRound: vi.fn(), onCallSpecialist: vi.fn(), onTakeLoan: vi.fn(),
    onRevealClue: vi.fn(), onCouncilPropose: vi.fn(), onLodgeClose: vi.fn(), onLodgeOpen: vi.fn(),
    onCancelInvestigation: vi.fn(), onPlan: vi.fn(), onSchedulePick: vi.fn(), onPlannerClose: vi.fn(), onUnschedule: vi.fn(),
    onSelfDone: vi.fn(), onRefuse: vi.fn(), onAdmin: vi.fn(), onAdminClose: vi.fn(),
    onToggleBalanceLog
  };
}

describe('BalanceLogger (journal d’équilibrage pour IA)', () => {
  it('enregistre une session complète et calcule les métriques agrégées', () => {
    const gm = new GameManager();
    gm.commonAreas = { hall: 80, paliers: 80 };
    const logger = new BalanceLogger();
    expect(logger.isRecording()).toBe(false);

    logger.start(gm, 0, '08h00', 'day');
    expect(logger.isRecording()).toBe(true);

    logger.log('quest_spawned', { id: 'q1' }, gm, 1, '09h00', 'day');
    gm.applyDeltas(15, 5);
    logger.log('quest_resolved', { id: 'q1', money: 15, reputation: 5, selfDone: false }, gm, 0, '09h30', 'day');
    gm.applyDeltas(-12, 0);
    logger.log('specialist_called', { kind: 'plombier', tier: 'standard', cost: 12 }, gm, 0, '10h00', 'day');
    gm.nextDay();
    logger.log('new_day', { day: gm.day }, gm, 0, '00h00', 'night');

    const report = logger.stop(gm, 0, '00h05', 'night');
    expect(logger.isRecording()).toBe(false);
    expect(report.schema).toBe('le-concierge-balance-log/v2');
    expect(report.aiInstructions).toContain('Le Concierge');
    expect(report.session.daysPlayed).toEqual({ from: 1, to: 2, count: 2 });
    expect(report.initialBuilding360).toBeDefined();
    expect(report.finalBuilding360).toBeDefined();
    expect(report.balanceMetrics.netDeltas.money).toBe(3);
    expect(report.balanceMetrics.netDeltas.reputation).toBe(5);
    expect(report.balanceMetrics.quests.spawned).toBe(1);
    expect(report.balanceMetrics.quests.resolved).toBe(1);
    expect(report.balanceMetrics.economy.earnedFromQuests).toBe(15);
    expect(report.balanceMetrics.economy.spentOnSpecialists).toBe(12);
    expect(report.balanceMetrics.choiceDistribution.freeChoicesPicked).toBe(1);
    expect(report.balanceMetrics.schedulePressure.dailyCapacityHours).toBeGreaterThan(0);
    expect(report.events.length).toBe(6); // start + 4 events + stop
  });
});

describe('UI — accès Admin restauré & contrôles de log équilibrage', () => {
  let root: HTMLElement;
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear()
    });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    root = document.createElement('div');
    document.body.appendChild(root);
  });
  afterEach(() => {
    root.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('bouton Admin visible sur TitleScreen et Pause, boutons de log présents dans Admin et Réglages', () => {
    const ts = new TitleScreen();
    ts.build(root, { hasSave: false, best: 0, buildingName: 'Les Lilas' });
    expect(root.querySelector('#btn-tadmin')?.classList.contains('hidden')).toBe(false);

    const ui = new UI();
    ui.build(root);
    const onToggle = vi.fn();
    ui.init(makeCallbacks(onToggle));
    expect(root.querySelector('#btn-admin-pause')?.classList.contains('hidden')).toBe(false);

    (root.querySelector('#btn-admin-log') as HTMLButtonElement).click();
    (root.querySelector('#btn-settings-log') as HTMLButtonElement).click();
    expect(onToggle).toHaveBeenCalledTimes(2);

    ui.refreshBalanceLog(true, 7);
    expect(root.querySelector('#btn-admin-log')?.textContent).toContain('7');
    expect(root.querySelector('#btn-settings-log')?.textContent).toContain('7');
    expect(root.querySelector('#adm-log-status')?.textContent).toContain('7');
  });
});

describe('Export Téléchargements Android (DownloadSaver)', () => {
  it('injecte DownloadSaverPlugin dans MainActivity.java et AndroidManifest.xml de façon idempotente', async () => {
    // @ts-expect-error module .mjs sans déclaration TypeScript
    const mod = await import('../tools/android-downloads-plugin.mjs');
    const baseJava = `package com.savagelion.leconcierge;\n\nimport com.getcapacitor.BridgeActivity;\n\npublic class MainActivity extends BridgeActivity {}\n`;
    const patchedJava = mod.withDownloadPluginMainActivity(baseJava);
    expect(patchedJava).toContain('registerPlugin(DownloadSaverPlugin.class);');
    expect(patchedJava).toContain('import android.os.Bundle;');
    expect(mod.withDownloadPluginMainActivity(patchedJava)).toBe(patchedJava);

    const baseXml = `<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n    <application android:allowBackup="true">\n    </application>\n</manifest>\n`;
    const patchedXml = mod.withDownloadPermissionManifest(baseXml);
    expect(patchedXml).toContain('android.permission.WRITE_EXTERNAL_STORAGE');
    expect(patchedXml).toContain('android:maxSdkVersion="28"');
    expect(mod.withDownloadPermissionManifest(patchedXml)).toBe(patchedXml);
  });

  it('exportJsonFile utilise DownloadSaver.saveToDownloads sur plateforme native Android', async () => {
    const saveMock = vi.fn().mockResolvedValue({ uri: 'content://media/external/downloads/1', location: 'Downloads' });
    vi.resetModules();
    vi.doMock('@capacitor/core', () => ({
      Capacitor: { isNativePlatform: () => true },
      registerPlugin: (name: string) => {
        expect(name).toBe('DownloadSaver');
        return { saveToDownloads: saveMock };
      }
    }));
    const { exportJsonFile } = await import('../src/utils/fileExport');
    const mode = await exportJsonFile('test.json', '{"ok":true}');
    expect(mode).toBe('downloaded');
    expect(saveMock).toHaveBeenCalledWith({
      filename: 'test.json',
      content: '{"ok":true}',
      mimeType: 'application/json'
    });
    vi.doUnmock('@capacitor/core');
  });
});
