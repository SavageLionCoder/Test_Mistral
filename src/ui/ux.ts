import { GameRules } from '../core/GameRules';
import { TimeSystem } from '../core/TimeSystem';
import type { DayPhase } from '../core/TimeSystem';
import type { BuildingTier, CouncilProposalKind, QuestData, WorkElement } from '../core/types';
import { decoIcon } from './icons';

export const GAUGE_ICONS: Record<string, string> = {
  'g-money': decoIcon('money', 'ico-gauge'),
  'g-rep': decoIcon('reputation', 'ico-gauge'),
  'g-upkeep': decoIcon('upkeep', 'ico-gauge')
};

export const TIER_NAMES: Record<BuildingTier, string> = {
  0: 'Crise',
  1: 'Niv. 1',
  2: 'Rénové',
  3: 'Prestige'
};

export const COUNCIL_KIND_META: Record<CouncilProposalKind, { icon: string; label: string }> = {
  improvement: { icon: decoIcon('wrench', 'ico-sm'), label: "Amélioration de l'immeuble" },
  rule: { icon: decoIcon('scroll', 'ico-sm'), label: 'Règle de copro' }
};

export const WORK_ELEMENT_META: Record<WorkElement, { icon: string; label: string }> = {
  escalier: { icon: decoIcon('stairs', 'ico-sm'), label: "Cage d’escalier" },
  lumieres: { icon: decoIcon('light', 'ico-sm'), label: 'Éclairage des communs' },
  toit: { icon: decoIcon('leaf', 'ico-sm'), label: 'Jardin sur le toit' },
  isolation: { icon: decoIcon('brick', 'ico-sm'), label: 'Isolation' }
};

export const PHASE_ORDER: DayPhase[] = ['dawn', 'day', 'dusk', 'night'];

export const PHASE_META: Record<DayPhase, { icon: string; label: string; duty: string }> = {
  dawn: { icon: decoIcon('dawn', 'ico-sm'), label: 'Aube', duty: 'Ouverture de la loge' },
  day: { icon: decoIcon('day', 'ico-sm'), label: 'Journée', duty: 'Accueil & doléances' },
  dusk: { icon: decoIcon('dusk', 'ico-sm'), label: 'Crépuscule', duty: 'Ronde du soir' },
  night: { icon: decoIcon('night', 'ico-sm'), label: 'Nuit', duty: 'Veille de nuit' }
};

/** Icône SVG de phase avec espace finale, telle qu'affichée dans la pilule de jour. */
export function phaseIcon(phase: DayPhase): string {
  return PHASE_META[phase].icon + ' ';
}

/** Titre affiché sur carte / bulle / fiche : préfixe « Partie X/5 » pour les arcs suivis. */
export function questLabel(q: QuestData): string {
  return q.part && q.parts ? `Partie ${q.part}/${q.parts} · ${q.title}` : q.title;
}

export interface TrustPill {
  stars: string;
  label: string;
  cls: 'pos' | 'neg' | 'neu';
}

/** Pilule de confiance affichée dans la fiche quête (étoiles géométriques + libellé + classe couleur). */
export function trustPill(trust: number): TrustPill {
  const stars = trust > 0 ? '★'.repeat(trust) + ' ' : trust < 0 ? '◆ ' : '';
  return {
    stars,
    label: GameRules.trustLabel(trust),
    cls: trust > 0 ? 'pos' : trust < 0 ? 'neg' : 'neu'
  };
}

export interface DeltaInfo {
  text: string;
  cls: 'pos' | 'neg';
}

/** Impact d'un choix affiché avant le clic ; null si aucun impact. */
export function deltaInfo(v: number, icon: string, invertColor = false): DeltaInfo | null {
  if (v === 0) return null;
  const good = invertColor ? v < 0 : v > 0;
  return { text: (v > 0 ? '+' : '') + v + ' ' + icon, cls: good ? 'pos' : 'neg' };
}

/** Largeur de remplissage d'une jauge (%) : 0 si à 0, minimum visible 6 % sinon. */
export function gaugeFillWidth(v: number): number {
  return v <= 0 ? 0 : Math.max(v, 6);
}

export interface GaugeTrend {
  icon: string;
  cls: string;
}

/** Flèche de tendance ▲/▼ d'une jauge entre deux rafraîchissements. */
export function gaugeTrend(v: number, prevV: number): GaugeTrend {
  const icon = v > prevV ? '▲' : v < prevV ? '▼' : '';
  const cls = 'trend ' + (v === prevV ? '' : v > prevV ? 'up' : 'down');
  return { icon, cls };
}

/** Seuil d'alerte visuelle d'une jauge (pulse rouge). */
export function isGaugeCritical(v: number): boolean {
  return v < 20;
}

/** Heure affichée « HHhMM » (24 h) à la progression p : répartie sur les 24 h, aube à 6 h, arrondie à la minute (cf. TimeSystem.hourAt). */
export function clockText(p: number): string {
  const totalMin = Math.round(TimeSystem.hourAt(p) * 60) % (24 * 60);
  const hh = Math.floor(totalMin / 60);
  const mm = totalMin % 60;
  return String(hh).padStart(2, '0') + 'h' + String(mm).padStart(2, '0');
}

/** Médaille SVG Art Déco de fin de partie selon les jours tenus. */
export function medalFor(days: number): string {
  if (days >= 10) return decoIcon('medal_gold', 'ico-medal gold');
  if (days >= 5) return decoIcon('medal_silver', 'ico-medal silver');
  if (days >= 3) return decoIcon('medal_bronze', 'ico-medal bronze');
  return decoIcon('building', 'ico-medal');
}

export interface GameOverSummary {
  day: number;
  questsResolved: number;
  reputation: number;
}

/** Texte de l'écran de game over (raison + score), lignes séparées par \n. */
export function gameOverText(g: GameOverSummary): string {
  const reason = g.reputation <= 0 ? 'Réputation à 0 : vous êtes viré.' : 'Faillite du syndic.';
  return 'Partie terminée\n' + reason + '\nJours tenus : ' + g.day + '\nQuêtes résolues : ' + g.questsResolved;
}

export const BUBBLE_PORTRAIT_MAX_WIDTH = 680;
export const BUBBLE_MIN_GAP = { portrait: 58, landscape: 66 } as const;
export const BUBBLE_FALLBACK_SIZE = { portraitW: 148, landscapeW: 178, h: 52 } as const;
export const BUBBLE_MIN_Y = 74;
export const BUBBLE_BOTTOM_MARGIN = { portrait: 146, landscape: 126 } as const;
const BUBBLE_EDGE = { portrait: 8, landscapeMin: 12, landscapeOffset: 14 } as const;

/** La scène passe en layout portrait sous 680 px de large. */
export function isPortraitWidth(w: number): boolean {
  return w < BUBBLE_PORTRAIT_MAX_WIDTH;
}

export interface BubblePosInput {
  w: number;
  h: number;
  sx: number;
  sy: number;
  isLeft: boolean;
  bw: number;
  bh: number;
  usedY: number[];
  minY?: number;
}

export interface BubblePos {
  x: number;
  y: number;
}

/**
 * Position écran d'une bulle de quête projetée depuis la 3D :
 * bords selon portrait/paysage, clamp vertical, anti-chevauchement par colonne.
 */
export function computeBubblePos(input: BubblePosInput): BubblePos {
  const { w, h, sx, sy, isLeft, bw, bh, usedY, minY } = input;
  const isPortrait = isPortraitWidth(w);
  const minGap = isPortrait ? BUBBLE_MIN_GAP.portrait : BUBBLE_MIN_GAP.landscape;
  const top = minY ?? BUBBLE_MIN_Y;

  let tx: number;
  if (isPortrait) {
    tx = isLeft ? BUBBLE_EDGE.portrait : Math.max(BUBBLE_EDGE.portrait, w - bw - BUBBLE_EDGE.portrait);
  } else {
    tx = isLeft ? sx - bw - BUBBLE_EDGE.landscapeOffset : sx + BUBBLE_EDGE.landscapeOffset;
    tx = Math.max(BUBBLE_EDGE.landscapeMin, Math.min(w - bw - BUBBLE_EDGE.landscapeMin, tx));
  }

  let ty = sy - bh * 0.5;
  const maxY = h - (isPortrait ? BUBBLE_BOTTOM_MARGIN.portrait : BUBBLE_BOTTOM_MARGIN.landscape) - bh;
  ty = Math.max(top, Math.min(maxY, ty));

  for (const prevY of usedY) {
    if (Math.abs(ty - prevY) < minGap) {
      ty = Math.min(maxY, prevY + minGap);
    }
  }
  usedY.push(ty);

  return { x: Math.round(tx), y: Math.round(ty) };
}

/** Bulle passée en « urgent » (rouge) au-delà de ce seuil de criticité. */
export function isUrgentBubble(criticality: number): boolean {
  return criticality > 0.65;
}

/** Largeur de la mini-barre de temps restant d'une bulle (%). */
export function bubbleBarWidth(criticality: number): number {
  return Math.max(4, Math.round((1 - criticality) * 100));
}

/** Badge d'une bulle : « ? » pour un mystère, sinon « ! » ou le compte à rebours (s). */
export function bubbleBadgeText(criticality: number, mystery: boolean): string {
  if (mystery) return '?';
  if (criticality <= 0.65) return '!';
  return String(Math.max(1, Math.min(9, Math.ceil((1 - criticality) * 25))));
}

export interface TitleInfo {
  hasSave: boolean;
  best: number;
  buildingName: string;
  /** Chantier 09 — scénarios d'immeubles sélectionnables. */
  scenarios?: { id: string; name: string; difficulty: string; chips: string[] }[];
}

/** HTML de la carte de l'écran titre (bouton Continuer uniquement s'il y a une sauvegarde). */
export function titleHtml(info: TitleInfo, logoSrc: string): string {
  return `
      <div class="title-card">
        <img class="title-logo" src="${logoSrc}" alt="Le Concierge" />
        <h1>LE CONCIERGE</h1>
        <p class="tagline">Veillez sur « ${info.buildingName} »… et résolvez ses mystères.</p>
        <div class="title-stats">
          <span class="title-best">${decoIcon('trophy', 'ico-sm')} Record : ${info.best} j</span>
          <span class="title-building"><span class="b-name">${decoIcon('building', 'ico-sm')} ${info.buildingName}</span><span class="b-state">Actif</span></span>
        </div>
        ${info.scenarios?.length ? `<div class="scenario-row">${info.scenarios
          .map(
            (sc, i) => `<button type="button" class="scenario-btn${i === 0 ? ' selected' : ''}" data-scenario="${sc.id}">
              <b>${sc.name}</b><span class="scenario-diff">${sc.difficulty}</span>
              <span class="scenario-chips">${sc.chips.map((c) => `<em>${c}</em>`).join('')}</span>
            </button>`
          )
          .join('')}</div>` : ''}
        <div class="title-buttons">
          ${info.hasSave ? `<button id="btn-continue" class="tbtn primary">${decoIcon('play', 'ico-sm')} Continuer</button>` : ''}
          <button id="btn-newgame" class="tbtn ${info.hasSave ? 'secondary' : 'primary'}">Nouvelle partie</button>
          <button id="btn-tsettings" class="tbtn ghost">${decoIcon('settings', 'ico-sm')} Réglages</button>
          <button id="btn-tadmin" class="tbtn ghost">${decoIcon('admin', 'ico-sm')} Admin</button>
        </div>
        <p class="hint">Sauvegarde automatique · Évolution des voisins et de l'immeuble</p>
      </div>`;
}
