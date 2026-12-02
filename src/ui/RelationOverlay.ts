import * as THREE from 'three';
import type { GameManager } from '../core/GameManager';
import { GameRules } from '../core/GameRules';
import type { Building } from '../world/Building';

/**
 * Chantier 17 — Calque Relations : overlay SVG léger (0 coût WebGL) superposant
 * des arcs dorés entre alliés (alliance >= 1) et des traits rouges pointillés
 * entre rivaux (alliance <= -1), aligné sur les positions projetées des appartements.
 */
export class RelationOverlay {
  private svg: SVGSVGElement;
  private visible = false;

  constructor(container: HTMLElement) {
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.id = 'rel-overlay';
    this.svg.classList.add('hidden');
    container.appendChild(this.svg);
  }

  toggle(): boolean {
    this.visible = !this.visible;
    this.svg.classList.toggle('hidden', !this.visible);
    return this.visible;
  }

  isVisible(): boolean {
    return this.visible;
  }

  /** Recalcule les arcs selon les positions écran des appartements (appelé quand visible). */
  update(camera: THREE.Camera, canvas: HTMLElement, building: Building, gm: GameManager): void {
    if (!this.visible) return;
    const rect = canvas.getBoundingClientRect();
    this.svg.setAttribute('viewBox', '0 0 ' + Math.max(1, rect.width) + ' ' + Math.max(1, rect.height));
    this.svg.innerHTML = '';
    const apts = building.apartments.filter((a) => a.resident);
    const pts = apts.map((a) => {
      const v = a.getBubbleAnchorWorld().clone().project(camera);
      return { apt: a, x: (v.x * 0.5 + 0.5) * rect.width, y: (-v.y * 0.5 + 0.5) * rect.height };
    });
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const ra = pts[i].apt.resident!;
        const rb = pts[j].apt.resident!;
        const aff = GameRules.baseAffinity(ra, rb, gm.building.columns || 2) + (gm.alliances[GameRules.pairKey(ra.id, rb.id)] ?? 0);
        if (aff >= 1) this.drawArc(pts[i], pts[j], false);
        else if (aff <= -1) this.drawArc(pts[i], pts[j], true);
      }
    }
  }

  private drawArc(a: { x: number; y: number }, b: { x: number; y: number }, rival: boolean): void {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 - Math.max(24, Math.abs(a.x - b.x) * 0.25);
    path.setAttribute('d', 'M ' + a.x + ' ' + a.y + ' Q ' + mx + ' ' + my + ' ' + b.x + ' ' + b.y);
    path.setAttribute('class', rival ? 'rel-rival' : 'rel-ally');
    this.svg.appendChild(path);
  }
}
