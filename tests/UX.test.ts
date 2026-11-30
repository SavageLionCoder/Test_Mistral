import { describe, it, expect } from 'vitest';
import { TimeSystem } from '../src/core/TimeSystem';
import {
  BUBBLE_BOTTOM_MARGIN,
  BUBBLE_FALLBACK_SIZE,
  BUBBLE_MIN_GAP,
  BUBBLE_MIN_Y,
  BUBBLE_PORTRAIT_MAX_WIDTH,
  COUNCIL_KIND_META,
  DAY_TIMELINE_MARKS,
  GAUGE_ICONS,
  PHASE_META,
  PHASE_ORDER,
  TIER_NAMES,
  bubbleBadgeText,
  bubbleBarWidth,
  clockText,
  computeBubblePos,
  dayProgressWidth,
  deltaInfo,
  gameOverText,
  gaugeFillWidth,
  gaugeTrend,
  isGaugeCritical,
  isPortraitWidth,
  isUrgentBubble,
  medalFor,
  phaseIcon,
  questLabel,
  titleHtml,
  trustPill
} from '../src/ui/ux';
import type { QuestData } from '../src/core/types';

const q = (over: Partial<QuestData>): QuestData => ({
  id: 'q1',
  title: 'Fuite au 2B',
  description: 'desc',
  residentId: 'leon',
  mystery: false,
  caseId: '',
  choices: [],
  ...over
});

describe('UX — libellés de quête (carte, bulle, fiche)', () => {
  it('préfixe « Partie X/5 » les arcs suivis', () => {
    expect(questLabel(q({ chain: 'c1', part: 2, parts: 5 }))).toBe('Partie 2/5 · Fuite au 2B');
    expect(questLabel(q({ chain: 'c1', part: 1, parts: 5 }))).toBe('Partie 1/5 · Fuite au 2B');
  });

  it('titre seul pour une quête simple (ou part sans parts)', () => {
    expect(questLabel(q({}))).toBe('Fuite au 2B');
    expect(questLabel(q({ part: 3 }))).toBe('Fuite au 2B');
  });
});

describe('UX — pilule de confiance de la fiche quête', () => {
  it('étoiles + libellé + classe selon la confiance [-2..3]', () => {
    expect(trustPill(3)).toEqual({ stars: '★★★ ', label: 'Allié fidèle', cls: 'pos' });
    expect(trustPill(1)).toEqual({ stars: '★ ', label: 'Reconnaissant', cls: 'pos' });
    expect(trustPill(0)).toEqual({ stars: '', label: 'Voisin', cls: 'neu' });
    expect(trustPill(-1)).toEqual({ stars: '⛈ ', label: 'Contrarié', cls: 'neg' });
    expect(trustPill(-2)).toEqual({ stars: '⛈ ', label: 'Hostile', cls: 'neg' });
  });
});

describe('UX — impacts affichés avant le clic (choix de quête)', () => {
  it('formate « +v icon » en vert si positif, rouge si négatif', () => {
    expect(deltaInfo(5, '💵')).toEqual({ text: '+5 💵', cls: 'pos' });
    expect(deltaInfo(-10, '⭐')).toEqual({ text: '-10 ⭐', cls: 'neg' });
  });

  it('retourne null si aucun impact (delta 0 non affiché)', () => {
    expect(deltaInfo(0, '💵')).toBeNull();
  });

  it('invertColor inverse le sens du positif (coût affiché en vert quand négatif)', () => {
    expect(deltaInfo(-5, '💵', true)?.cls).toBe('pos');
    expect(deltaInfo(5, '💵', true)?.cls).toBe('neg');
  });
});

describe('UX — jauges du HUD (argent / réputation)', () => {
  it('icônes de jauges', () => {
    expect(GAUGE_ICONS['g-money']).toBe('💰');
    expect(GAUGE_ICONS['g-rep']).toBe('⭐');
    expect(GAUGE_ICONS['g-upkeep']).toBe('🧹');
  });

  it('remplissage : 0 à jauge vide, minimum visible 6 %, sinon la valeur', () => {
    expect(gaugeFillWidth(0)).toBe(0);
    expect(gaugeFillWidth(-3)).toBe(0);
    expect(gaugeFillWidth(4)).toBe(6);
    expect(gaugeFillWidth(50)).toBe(50);
    expect(gaugeFillWidth(100)).toBe(100);
  });

  it('flèche de tendance ▲/▼ selon le changement', () => {
    expect(gaugeTrend(60, 50)).toEqual({ icon: '▲', cls: 'trend up' });
    expect(gaugeTrend(40, 50)).toEqual({ icon: '▼', cls: 'trend down' });
    expect(gaugeTrend(50, 50)).toEqual({ icon: '', cls: 'trend ' });
  });

  it('état critique sous 20 (pulse rouge)', () => {
    expect(isGaugeCritical(19)).toBe(true);
    expect(isGaugeCritical(20)).toBe(false);
    expect(isGaugeCritical(50)).toBe(false);
  });
});

describe('UX — journée : phases et barre de progression', () => {
  it('4 phases dans l’ordre du cycle', () => {
    expect(PHASE_ORDER).toEqual(['dawn', 'day', 'dusk', 'night']);
    for (const ph of PHASE_ORDER) {
      expect(PHASE_META[ph].icon).toBeTruthy();
      expect(PHASE_META[ph].label).toBeTruthy();
      expect(PHASE_META[ph].duty).toBeTruthy();
    }
  });

  it('icône de phase pour la pilule de jour', () => {
    expect(phaseIcon('day')).toBe('☀️ ');
    expect(phaseIcon('dawn')).toBe('🌅 ');
    expect(phaseIcon('dusk')).toBe('🌇 ');
    expect(phaseIcon('night')).toBe('🌙 ');
  });

  it('barre de progression clampée à [0, 100] %', () => {
    expect(dayProgressWidth(0)).toBe(0);
    expect(dayProgressWidth(0.5)).toBe(50);
    expect(dayProgressWidth(1)).toBe(100);
    expect(dayProgressWidth(-0.2)).toBe(0);
    expect(dayProgressWidth(1.4)).toBe(100);
  });

  it('frise de la journée : repères 6h / Midi / 18h calés sur le cycle (0 / 25 / 50 %)', () => {
    expect(DAY_TIMELINE_MARKS.map((m) => m.hour)).toEqual([6, 12, 18]);
    expect(DAY_TIMELINE_MARKS.map((m) => m.label)).toEqual(['6h', 'Midi', '18h']);
    expect(DAY_TIMELINE_MARKS.map((m) => m.progress)).toEqual([0, 0.25, 0.5]);
  });
});

describe('UX — horloge de la pilule HUD (haut à droite)', () => {
  it('formate « HHhMM » sur 24 h : 6h à p=0, midi à 25 %, 18h à 50 %, minuit à 75 %', () => {
    expect(clockText(0)).toBe('06h00');
    expect(clockText(0.25)).toBe('12h00');
    expect(clockText(0.5)).toBe('18h00');
    expect(clockText(0.75)).toBe('00h00');
    expect(clockText(0.72)).toBe('23h17');
  });

  it('couvre les 24 heures exactement et reste cohérente avec le cycle jour/nuit', () => {
    const hours = new Set<number>();
    for (let h = 0; h < 24; h++) {
      const txt = clockText(TimeSystem.progressAtHour(h));
      expect(txt).toBe(String(h).padStart(2, '0') + 'h00');
      hours.add(Number(txt.slice(0, 2)));
    }
    expect(hours.size).toBe(24);
    expect(TimeSystem.computeCycleWeights(TimeSystem.progressAtHour(6)).phase).toBe('dawn');
    expect(TimeSystem.computeCycleWeights(TimeSystem.progressAtHour(12)).phase).toBe('day');
    expect(TimeSystem.computeCycleWeights(TimeSystem.progressAtHour(18) + 1e-9).dusk).toBeGreaterThan(0);
    expect(TimeSystem.computeCycleWeights(TimeSystem.progressAtHour(0)).phase).toBe('night');
  });
});

describe('UX — palier visuel de l’immeuble', () => {
  it('noms des 4 paliers', () => {
    expect(TIER_NAMES).toEqual({ 0: 'Crise', 1: 'Niv. 1', 2: 'Rénové', 3: 'Prestige' });
  });
});

describe('UX — kinds de propositions du conseil syndical', () => {
  it('amélioration 🔧 vs règle de copro 📜', () => {
    expect(COUNCIL_KIND_META.improvement).toEqual({ icon: '🔧', label: "Amélioration de l'immeuble" });
    expect(COUNCIL_KIND_META.rule).toEqual({ icon: '📜', label: 'Règle de copro' });
  });
});

describe('UX — écran de game over (médaille + texte + record)', () => {
  it('médaille selon les jours tenus : 🥉≥3, 🥈≥5, 🥇≥10, 🏫 sinon', () => {
    expect(medalFor(1)).toBe('🏫');
    expect(medalFor(2)).toBe('🏫');
    expect(medalFor(3)).toBe('🥉');
    expect(medalFor(4)).toBe('🥉');
    expect(medalFor(5)).toBe('🥈');
    expect(medalFor(9)).toBe('🥈');
    expect(medalFor(10)).toBe('🥇');
    expect(medalFor(30)).toBe('🥇');
  });

  it('texte sur 4 lignes avec la bonne raison (réputation 0 = viré, sinon faillite)', () => {
    const t1 = gameOverText({ day: 4, questsResolved: 12, reputation: 0 });
    expect(t1.split('\n')).toEqual([
      'Partie terminée',
      'Réputation à 0 : vous êtes viré.',
      'Jours tenus : 4',
      'Quêtes résolues : 12'
    ]);
    const t2 = gameOverText({ day: 2, questsResolved: 1, reputation: 50 });
    expect(t2.split('\n')[1]).toBe('Faillite du syndic.');
  });
});

describe('UX — bulles de quête projetées (layout responsive)', () => {
  it('seuil portrait < 680 px', () => {
    expect(BUBBLE_PORTRAIT_MAX_WIDTH).toBe(680);
    expect(isPortraitWidth(390)).toBe(true);
    expect(isPortraitWidth(679)).toBe(true);
    expect(isPortraitWidth(680)).toBe(false);
    expect(isPortraitWidth(1280)).toBe(false);
  });

  it('constantes de layout : écart anti-chevauchement, marges, tailles de secours', () => {
    expect(BUBBLE_MIN_GAP).toEqual({ portrait: 58, landscape: 66 });
    expect(BUBBLE_BOTTOM_MARGIN).toEqual({ portrait: 146, landscape: 126 });
    expect(BUBBLE_MIN_Y).toBe(74);
    expect(BUBBLE_FALLBACK_SIZE).toEqual({ portraitW: 148, landscapeW: 178, h: 52 });
  });

  it('portrait : bulles épinglées sur les bords gauche/droite (8 px)', () => {
    const left = computeBubblePos({ w: 390, h: 844, sx: 200, sy: 400, isLeft: true, bw: 148, bh: 52, usedY: [] });
    expect(left).toEqual({ x: 8, y: 374 });
    const right = computeBubblePos({ w: 390, h: 844, sx: 200, sy: 400, isLeft: false, bw: 148, bh: 52, usedY: [] });
    expect(right.x).toBe(390 - 148 - 8);
  });

  it('paysage : bulle à côté du point projeté, clampée dans l’écran', () => {
    const left = computeBubblePos({ w: 1280, h: 800, sx: 300, sy: 400, isLeft: true, bw: 178, bh: 52, usedY: [] });
    expect(left.x).toBe(300 - 178 - 14);
    const right = computeBubblePos({ w: 1280, h: 800, sx: 300, sy: 400, isLeft: false, bw: 178, bh: 52, usedY: [] });
    expect(right.x).toBe(300 + 14);
    const clampLeft = computeBubblePos({ w: 1280, h: 800, sx: 10, sy: 400, isLeft: true, bw: 178, bh: 52, usedY: [] });
    expect(clampLeft.x).toBe(12);
    const clampRight = computeBubblePos({ w: 1280, h: 800, sx: 1200, sy: 400, isLeft: false, bw: 178, bh: 52, usedY: [] });
    expect(clampRight.x).toBe(1280 - 178 - 12);
  });

  it('clamp vertical : jamais au-dessus du HUD (minY 74), jamais sous la zone basse', () => {
    const top = computeBubblePos({ w: 1280, h: 800, sx: 300, sy: 0, isLeft: false, bw: 178, bh: 52, usedY: [] });
    expect(top.y).toBe(74);
    const bottomPortrait = computeBubblePos({ w: 390, h: 844, sx: 200, sy: 5000, isLeft: true, bw: 148, bh: 52, usedY: [] });
    expect(bottomPortrait.y).toBe(844 - 146 - 52);
    const bottomLandscape = computeBubblePos({ w: 1280, h: 844, sx: 300, sy: 5000, isLeft: false, bw: 178, bh: 52, usedY: [] });
    expect(bottomLandscape.y).toBe(844 - 126 - 52);
    expect(bottomLandscape.y - bottomPortrait.y).toBe(20);
  });

  it('clamp vertical : minY explicite prioritaire (hauteur réelle du HUD, ex. HUD sur 2 lignes)', () => {
    const top = computeBubblePos({ w: 1280, h: 800, sx: 300, sy: 0, isLeft: false, bw: 178, bh: 52, usedY: [], minY: 130 });
    expect(top.y).toBe(130);
    const topDefault = computeBubblePos({ w: 1280, h: 800, sx: 300, sy: 0, isLeft: false, bw: 178, bh: 52, usedY: [] });
    expect(topDefault.y).toBe(BUBBLE_MIN_Y);
  });

  it('anti-chevauchement vertical par colonne : décalage de minGap (58 portrait / 66 paysage)', () => {
    const usedP: number[] = [];
    const a = computeBubblePos({ w: 390, h: 844, sx: 100, sy: 400, isLeft: true, bw: 148, bh: 52, usedY: usedP });
    const b = computeBubblePos({ w: 390, h: 844, sx: 100, sy: 400, isLeft: true, bw: 148, bh: 52, usedY: usedP });
    expect(a.y).toBe(374);
    expect(b.y).toBe(374 + 58);

    const usedL: number[] = [];
    computeBubblePos({ w: 1280, h: 800, sx: 300, sy: 400, isLeft: true, bw: 178, bh: 52, usedY: usedL });
    const b2 = computeBubblePos({ w: 1280, h: 800, sx: 300, sy: 400, isLeft: true, bw: 178, bh: 52, usedY: usedL });
    expect(b2.y).toBe(374 + 66);
  });

  it('anti-chevauchement clampé sur le bord bas', () => {
    const used: number[] = [640];
    const r = computeBubblePos({ w: 390, h: 844, sx: 100, sy: 650, isLeft: true, bw: 148, bh: 52, usedY: used });
    expect(r.y).toBe(844 - 146 - 52);
  });

  it('résultat arrondi en entiers (translate3d px)', () => {
    const r = computeBubblePos({ w: 1280, h: 800, sx: 100.7, sy: 100.4, isLeft: false, bw: 178, bh: 52, usedY: [] });
    expect(Number.isInteger(r.x)).toBe(true);
    expect(Number.isInteger(r.y)).toBe(true);
    expect(r.x).toBe(Math.round(100.7 + 14));
  });

  it('barre de temps restant : 100 % → 4 % minimum', () => {
    expect(bubbleBarWidth(0)).toBe(100);
    expect(bubbleBarWidth(0.5)).toBe(50);
    expect(bubbleBarWidth(1)).toBe(4);
    expect(bubbleBarWidth(0.96)).toBe(4);
  });

  it('état urgent au-delà de 0.65 de criticité', () => {
    expect(isUrgentBubble(0.65)).toBe(false);
    expect(isUrgentBubble(0.66)).toBe(true);
    expect(isUrgentBubble(1)).toBe(true);
  });

  it('badge : « ? » mystère, sinon « ! » ou compte à rebours en secondes', () => {
    expect(bubbleBadgeText(0.5, false)).toBe('!');
    expect(bubbleBadgeText(0.61, false)).toBe('10');
    expect(bubbleBadgeText(0.9, false)).toBe('3');
    expect(bubbleBadgeText(1, false)).toBe('1');
    expect(bubbleBadgeText(0.5, true)).toBe('?');
    expect(bubbleBadgeText(0.9, true)).toBe('?');
  });
});

describe('UX — écran titre', () => {
  const info = { hasSave: true, best: 12, buildingName: 'Les Lilas' };

  it('affiche logo, record, immeuble et les 3 boutons quand une sauvegarde existe', () => {
    const html = titleHtml(info, 'logo.png');
    expect(html).toContain('src="logo.png"');
    expect(html).toContain('LE CONCIERGE');
    expect(html).toContain('🏆 Record : 12 j');
    expect(html).toContain('🏢 Les Lilas');
    expect(html).toContain('Actif');
    expect(html).toContain('« Les Lilas »');
    expect(html).toContain('id="btn-continue"');
    expect(html).toContain('▶ Continuer');
    expect(html).toContain('id="btn-newgame"');
    expect(html).toContain('Nouvelle partie');
    expect(html).toContain('id="btn-tsettings"');
    expect(html).toContain('⚙ Réglages');
    expect(html).toContain('Sauvegarde automatique');
  });

  it('bouton Continuer présent uniquement avec une sauvegarde ; Nouvelle partie en primaire sinon', () => {
    const withSave = titleHtml(info, 'logo.png');
    expect(withSave).toContain('id="btn-continue"');
    expect(withSave).toContain('class="tbtn secondary"');
    const noSave = titleHtml({ ...info, hasSave: false }, 'logo.png');
    expect(noSave).not.toContain('btn-continue');
    expect(noSave).toContain('class="tbtn primary"');
  });
});
