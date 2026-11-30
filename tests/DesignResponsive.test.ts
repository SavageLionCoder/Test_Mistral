import { describe, it, expect } from 'vitest';
import { readFileSync, mkdtempSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Contrats de design & responsive : l'app est mobile-first (APK Android + web mobile).
 * Ces tests épinglent les règles structurelles de index.html et des feuilles CSS de src/
 * (style.css + panels/screens/lodge/concierge.css, dans l'ordre des <link>) :
 * viewport, safe-area, tailles de texte, réduction de mouvement, media queries,
 * couches z-index, sélecteurs des composants UI) pour éviter toute régression visuelle.
 */

const CSS_FILES = ['style.css', 'panels.css', 'screens.css', 'lodge.css', 'concierge.css'];
const css = CSS_FILES.map((f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')).join('\n');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** z-index de la première règle contenant le sélecteur (ex. '#sheet' ne matche pas '#sheet-backdrop'). */
function zIndexOf(selector: string): number {
  const re = new RegExp(escapeRe(selector) + '(?![\\w-])[^{}]*\\{[^}]*?z-index:\\s*(\\d+)', 'm');
  const m = css.match(re);
  return m ? Number(m[1]) : -1;
}

describe('Design — index.html (coquille mobile)', () => {
  it('document français avec titre du jeu', () => {
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain('<title>Le Concierge</title>');
  });

  it('viewport mobile verrouillé : zoom désactivé, safe-area (encoche) gérée', () => {
    const meta = html.match(/<meta name="viewport" content="([^"]*)"/);
    expect(meta).not.toBeNull();
    const content = meta![1];
    for (const token of [
      'width=device-width',
      'initial-scale=1.0',
      'maximum-scale=1.0',
      'user-scalable=no',
      'viewport-fit=cover'
    ]) {
      expect(content).toContain(token);
    }
  });

  it('theme-color + conteneur #app + bootstrap module', () => {
    expect(html).toContain('<meta name="theme-color" content="#0d1b3e" />');
    expect(html).toContain('<div id="app"></div>');
    expect(html).toContain('/src/main.ts');
  });
});

describe('Design — jetons visuels (style.css)', () => {
  it('palette nuit parisienne définie en :root', () => {
    expect(css).toContain(':root');
    expect(css).toContain('--bg-night: #0d1b3e');
    expect(css).toContain('--gold: #ffd166');
    expect(css).toContain('--font-ui');
  });

  it('verre dépoli (glassmorphism) sur le HUD et les overlays', () => {
    expect(css).toContain('backdrop-filter: blur(8px)');
    expect(css).toContain('-webkit-backdrop-filter');
  });

  it('ripple au tap sur les boutons + tap highlight transparent', () => {
    expect(css).toContain('-webkit-tap-highlight-color: transparent');
    expect(css).toContain('.ripple');
    expect(css).toContain('@keyframes ripple');
  });

  it('classe utilitaire .hidden disponible partout', () => {
    expect(css).toContain('.hidden { display: none !important; }');
  });

  it('touch-action: manipulation (pas de double-tap zoom sur mobile)', () => {
    expect(css).toContain('touch-action: manipulation');
  });
});

describe('Responsive — tailles de texte et safe-area', () => {
  it('taille de texte réglable S/M/L via data-textsize sur <html> (16 px de base)', () => {
    expect(css).toContain('html { font-size: 16px; }');
    expect(css).toContain('html[data-textsize="S"] { font-size: 14px; }');
    expect(css).toContain('html[data-textsize="L"] { font-size: 18px; }');
  });

  it('safe-area insets (encoche) en haut du HUD et en bas des bottom sheets', () => {
    expect(css).toContain('env(safe-area-inset-top)');
    expect(css).toContain('env(safe-area-inset-bottom)');
  });

  it('media query portrait < 480 px : bulles et jauges compactées', () => {
    const m = css.match(/@media \(max-width: 480px\) \{([\s\S]*?)\n\}/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain('.quest-bubble');
    expect(m![1]).toContain('.gauge');
  });

  it('bottom sheets et overlays dimensionnés en vw/vh (jamais plus larges que l’écran)', () => {
    expect(css).toContain('width: min(96vw, 30rem)'); // #sheet + .lodge-sheet
    expect(css).toContain('height: min(78vh, 42rem)'); // #sheet : hauteur fixe
    expect(css).toContain('height: min(74vh, 40rem)'); // .lodge-sheet : hauteur fixe
    expect(css).toContain('width: min(96vw, 32rem)'); // carte enquête
    expect(css).toContain('max-height: 66vh');
    expect(css).toContain('width: min(92vw, 23.5rem)'); // carte titre
  });
});

describe('Accessibilité — réduction des animations', () => {
  it('respecte prefers-reduced-motion (media query OS)', () => {
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });

  it('réglage manuel data-reducedmotion="1" (depuis les Réglages) a le même effet', () => {
    expect(css).toContain('html[data-reducedmotion="1"]');
  });

  it('texte du game over en pre-line (sauts de ligne réels)', () => {
    const m = css.match(/#over-text \{[^}]*\}/);
    expect(m).not.toBeNull();
    expect(m![0]).toContain('white-space: pre-line');
  });
});

describe('Design — couches z-index (ordre des overlays)', () => {
  it('valeurs exactes', () => {
    expect(zIndexOf('#bubbles-layer')).toBe(12);
    expect(zIndexOf('#lobby')).toBe(14);
    expect(zIndexOf('#hud')).toBe(15);
    expect(zIndexOf('#sheet-backdrop')).toBe(19);
    expect(zIndexOf('#lodge-backdrop')).toBe(19);
    expect(zIndexOf('#sheet')).toBe(20);
    expect(zIndexOf('.lodge-sheet')).toBe(20);
    expect(zIndexOf('#investigation')).toBe(30);
    expect(zIndexOf('#gameover')).toBe(40);
    expect(zIndexOf('#pause-backdrop')).toBe(44);
    expect(zIndexOf('#pausemenu')).toBe(45);
    expect(zIndexOf('#settings')).toBe(45);
    expect(zIndexOf('#settings.over-title')).toBe(61);
    expect(zIndexOf('#tutorial')).toBe(55);
    expect(zIndexOf('#title')).toBe(60);
    expect(zIndexOf('#flash')).toBe(65);
    expect(zIndexOf('#float-layer')).toBe(66);
    expect(zIndexOf('#toast')).toBe(70);
    expect(zIndexOf('#loading')).toBe(100);
  });

  it('ordre : HUD < sheets < enquête < game over < pause < titre < feedback < chargement', () => {
    const z = zIndexOf;
    expect(z('#hud')).toBeLessThan(z('#sheet-backdrop'));
    expect(z('#sheet-backdrop')).toBeLessThan(z('#sheet'));
    expect(z('.lodge-sheet')).toBe(z('#sheet'));
    expect(z('#sheet')).toBeLessThan(z('#investigation'));
    expect(z('#investigation')).toBeLessThan(z('#gameover'));
    expect(z('#gameover')).toBeLessThan(z('#pause-backdrop'));
    expect(z('#pause-backdrop')).toBeLessThan(z('#pausemenu'));
    expect(z('#settings.over-title')).toBeGreaterThan(z('#title'));
    expect(z('#gameover')).toBeLessThan(z('#pausemenu'));
    expect(z('#pausemenu')).toBeLessThan(z('#tutorial'));
    expect(z('#tutorial')).toBeLessThan(z('#title'));
    expect(z('#title')).toBeLessThan(z('#flash'));
    expect(z('#flash')).toBeLessThan(z('#float-layer'));
    expect(z('#float-layer')).toBeLessThan(z('#toast'));
    expect(z('#toast')).toBeLessThan(z('#loading'));
    expect(z('#bubbles-layer')).toBeLessThan(z('#hud'));
    expect(z('#lobby')).toBeLessThan(z('#sheet-backdrop'));
  });
});

describe('Design — composants UI/UX présents dans le CSS', () => {
  it('HUD : jauges, pilule de jour, barre de journée colorée par phase, boutons', () => {
    for (const sel of [
      '#hud',
      '.gauge',
      '.gauge .fill',
      '.gauge .label',
      '.gauge .trend',
      '.gauge .trend.up',
      '.gauge .trend.down',
      '.gauge.critical',
      '#day-pill',
      '#tier-badge.tier-0',
      '#tier-badge.tier-2',
      '#tier-badge.tier-3',
      '#day-progress',
      '#day-progress-fill',
      '#day-progress .tl-mark',
      '#day-progress .tl-tick',
      '#day-progress .tl-label',
      '.hbtn',
      '.hbtn.active',
      '.cta-badge'
    ]) {
      expect(css).toContain(sel);
    }
    for (const ph of ['dawn', 'day', 'dusk', 'night']) {
      expect(css).toContain(`#day-progress-fill.phase-${ph}`);
    }
  });

  it('monde 2D projeté : bulles de quête (états urgent/mystère) + file du bas (cartes)', () => {
    for (const sel of [
      '#bubbles-layer',
      '.quest-bubble',
      '.quest-bubble.urgent',
      '.quest-bubble.mystery',
      '.qb-avatar',
      '.qb-bar',
      '.qb-bar-fill',
      '.qb-badge',
      '#lobby',
      '#queue',
      '#empty-state',
      '.card',
      '.card.is-mystery',
      '.card.urgent',
      '#cta-bar',
      '.investigate-cta',
      '.investigate-cta.no-mystery'
    ]) {
      expect(css).toContain(sel);
    }
  });

  it('fiche quête : sheet parchemin + portrait + confiance + choix avec impacts colorés', () => {
    for (const sel of [
      '#sheet-backdrop',
      '#sheet',
      '.sheet-handle',
      '.sheet-close',
      '.trust-pill',
      '.trust-pill.pos',
      '.trust-pill.neg',
      '.trust-pill.neu',
      '.choice',
      '.choice-label',
      '.delta-line',
      '.delta',
      '.delta.pos',
      '.delta.neg'
    ]) {
      expect(css).toContain(sel);
    }
    expect(css).toContain('@keyframes sheetIn');
  });

  it('loge du concierge : agenda, téléphone, conseil syndical', () => {
    for (const sel of [
      '#lodge-backdrop',
      '.lodge-sheet',
      '.lodge-head',
      '.lodge-pill',
      '.lodge-section',
      '.lodge-empty',
      '.ag-timeline',
      '.ag-progress',
      '.ag-marks',
      '.ag-marks .tl-mark',
      '.ag-marks .tl-tick',
      '.ag-marks .tl-label',
      '.ag-routine',
      '.ag-routine.current',
      '.ag-row',
      '.ag-apt',
      '.ph-row',
      '.ph-avatar',
      '.ph-answer',
      '.cs-row',
      '.cs-chip'
    ]) {
      expect(css).toContain(sel);
    }
  });

  it('enquête, game over, pause, réglages, titre, tutoriel, feedback (toast/flash/flottants)', () => {
    for (const sel of [
      '#investigation',
      '.inv-card',
      '.inv-btn',
      '.inv-suspect',
      '.clue-check',
      '#gameover',
      '.over-card',
      '#over-text',
      '#over-medal',
      '#over-best',
      '#pause-backdrop',
      '#pausemenu',
      '#settings',
      '.inv-x',
      '.set-row',
      '#title',
      '.title-card',
      '.title-buttons',
      '.tbtn',
      '.tbtn.danger',
      '#tutorial',
      '.tuto-card',
      '#toast',
      '#flash',
      '#flash.go',
      '#float-layer',
      '.float-text',
      '.float-text.pos',
      '.float-text.neg',
      '#loading'
    ]) {
      expect(css).toContain(sel);
    }
  });
});

describe('Design — stabilité verticale et cibles tactiles (audit UX P0-P2)', () => {
  it('bottom sheets en hauteur fixe avec scroll interne (la rue ne change plus de hauteur)', () => {
    expect(css).toContain('height: min(78vh, 42rem)'); // #sheet
    expect(css).toContain('height: min(74vh, 40rem)'); // .lodge-sheet
    expect(css).toContain('flex-direction: column'); // .lodge-sheet : onglets fixes, contenu scrollé
    expect(css).toContain('min-height: 0; overflow-y: auto;'); // .lodge-pane
  });

  it('lobby du bas : hauteur minimale stable (état vide vs cartes)', () => {
    expect(css).toContain('min-height: 3.4rem'); // #queue-wrap
  });

  it('cibles tactiles >= 44 px (WCAG 2.5.5) : boutons HUD, fermeture, onglets, ronde, ✕ enquête', () => {
    expect(css).toContain('min-width: 2.75rem'); // .hbtn
    expect(css).toContain('height: 2.75rem'); // .hbtn, .sheet-close, .inv-x
    expect(css).toContain('min-height: 44px'); // .ltab, .round-btn
  });

  it('contraste AA : libellés de section de la loge assombris', () => {
    expect(css).toContain('color: #7a4d12;'); // .lodge-section
  });
});

describe('Réorganisation HUD/lobby (pause & vitesse en bas, PA en haut, enquête dans la loge)', () => {
  it('barre du bas #cta-bar en space-between : pause à gauche, CONCIERGE au centre, vitesse à droite', () => {
    const m = css.match(/#cta-bar \{[^}]*\}/);
    expect(m).not.toBeNull();
    expect(m![0]).toContain('justify-content: space-between');
    expect(css).toContain('.cta-side');
  });

  it('pilule PA/énergie (#ap-pill) dans la ligne des jauges, à côté de g-upkeep', () => {
    expect(css).toContain('.hud-gauges #ap-pill');
  });

  it('plus de .hud-actions dans le HUD ; bouton ENQUÊTER intégré à la loge (#inv-lodge-wrap)', () => {
    expect(css).not.toContain('.hud-actions');
    expect(css).toContain('#inv-lodge-wrap');
    expect(css).toContain('#inv-lodge-wrap .investigate-cta');
  });
});

describe('Plein écran edge-to-edge (barre système + caméra)', () => {
  it('coquille en hauteur dynamique pleine écran : html/body 100% puis 100dvh', () => {
    const m = css.match(/html, body \{([^}]*)\}/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain('height: 100%;');
    expect(m![1]).toContain('height: 100dvh;');
  });

  it('HUD : marge haute = safe-area-inset-top (barre système + encoche caméra), côtés safe-area', () => {
    const m = css.match(/#hud \{[^}]*padding:\s*([^;]+);/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain('max(0.45rem, env(safe-area-inset-top))');
    expect(m![1]).toContain('env(safe-area-inset-left)');
    expect(m![1]).toContain('env(safe-area-inset-right)');
  });

  it('lobby du bas : marges safe-area bottom et côtés', () => {
    const m = css.match(/#lobby \{[^}]*padding:\s*([^;]+);/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain('max(0.65rem, env(safe-area-inset-bottom))');
    expect(m![1]).toContain('env(safe-area-inset-left)');
    expect(m![1]).toContain('env(safe-area-inset-right)');
  });

  it('textes flottants sous le HUD même avec encoche : top décalé du safe-area-inset-top', () => {
    const m = css.match(/\.float-text \{[^}]*top:\s*([^;]+);/);
    expect(m).not.toBeNull();
    expect(m![1]).toContain('env(safe-area-inset-top)');
  });

  it('capacitor.config.ts : fond Android = couleur nuit du jeu', () => {
    const cap = readFileSync(new URL('../capacitor.config.ts', import.meta.url), 'utf8');
    expect(cap).toContain('android: {');
    expect(cap).toContain("backgroundColor: '#0d1b3e'");
  });

  it('CI : le projet Android généré est rendu edge-to-edge juste après cap sync', () => {
    const wf = readFileSync(new URL('../.github/workflows/web.yml', import.meta.url), 'utf8');
    expect(wf).toContain('npx cap sync android');
    expect(wf).toContain('node tools/android-edge-to-edge.mjs');
    expect(wf.indexOf('npx cap sync android')).toBeLessThan(wf.indexOf('node tools/android-edge-to-edge.mjs'));
  });

  it('tools/android-edge-to-edge.mjs : barres système transparentes + cutout shortEdges + fond nuit, idempotent', () => {
    const script = fileURLToPath(new URL('../tools/android-edge-to-edge.mjs', import.meta.url));
    const dir = mkdtempSync(join(tmpdir(), 'edge2edge-'));
    const target = join(dir, 'styles.xml');
    writeFileSync(target, [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<resources>',
      '    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.Light.NoActionBar">',
      '        <item name="android:background">@null</item>',
      '    </style>',
      '</resources>'
    ].join('\n'));
    execFileSync(process.execPath, [script, target]);
    const once = readFileSync(target, 'utf8');
    for (const item of [
      '<item name="android:windowBackground">#0d1b3e</item>',
      '<item name="android:windowDrawsSystemBarBackgrounds">true</item>',
      '<item name="android:statusBarColor">@android:color/transparent</item>',
      '<item name="android:navigationBarColor">@android:color/transparent</item>',
      '<item name="android:windowLayoutInDisplayCutoutMode">shortEdges</item>'
    ]) {
      expect(once).toContain(item);
    }
    execFileSync(process.execPath, [script, target]);
    expect(readFileSync(target, 'utf8')).toBe(once);
  });
});
