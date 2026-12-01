import * as THREE from 'three';

const FOV_DEG = 26;
const HALF_FOV_TAN = Math.tan(THREE.MathUtils.degToRad(FOV_DEG * 0.5));
/** Légère élévation frontale pour révéler les parquets, seuils et profondeur des pièces sans distorsion. */
const ELEVATION_OFFSET = 0.28;

export class CameraController {
  camera: THREE.PerspectiveCamera;
  halfH = 4.4;
  halfW = 6.0;
  private home = new THREE.Vector3(0, 0.35, 22);
  private cur = { pos: new THREE.Vector3(0, 0.35, 22), lookY: 0.35, zoom: 1 };
  private target = { pos: new THREE.Vector3(0, 0.35, 22), lookY: 0.35, zoom: 1 };

  constructor(aspect: number) {
    const safeAspect = Math.max(aspect, 0.35);
    this.camera = new THREE.PerspectiveCamera(FOV_DEG, safeAspect, 0.5, 120);
    this.computeFrustum(safeAspect);
    this.cur.pos.copy(this.home);
    this.cur.lookY = this.home.y - ELEVATION_OFFSET;
    this.target.pos.copy(this.home);
    this.target.lookY = this.cur.lookY;
    this.applyCamera();
  }

  private computeFrustum(aspect: number): void {
    const safeAspect = Math.max(aspect, 0.35);
    // Cadrage frontal calibré : immeuble 4 étages (~5.04 × 6.4) + lampadaires + rue visibles sur mobile & desktop
    const minHalfW = safeAspect < 0.85 ? 3.28 : 5.2;
    const baseHalfH = safeAspect < 0.85 ? 5.2 : 4.95;
    this.halfH = Math.max(baseHalfH, minHalfW / safeAspect);
    this.halfW = this.halfH * safeAspect;
    const dist = this.halfH / HALF_FOV_TAN;
    const baseY = safeAspect < 0.85 ? 0.45 : 0.35;
    this.home.set(0, baseY + ELEVATION_OFFSET, dist);
    if (this.target.zoom === 1) {
      this.target.pos.copy(this.home);
      this.target.lookY = baseY;
    }
  }

  private applyCamera(): void {
    this.camera.position.copy(this.cur.pos);
    this.camera.zoom = this.cur.zoom;
    this.camera.lookAt(this.cur.pos.x, this.cur.lookY, 0);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  resize(aspect: number): void {
    const safeAspect = Math.max(aspect, 0.35);
    this.computeFrustum(safeAspect);
    if (this.target.zoom === 1) {
      this.cur.pos.copy(this.home);
      this.cur.lookY = this.target.lookY;
    }
    this.camera.aspect = safeAspect;
    this.applyCamera();
  }

  zoomTo(pos: { x: number; y: number; z: number }, zoom: number): void {
    const elev = zoom > 1.05 ? 0.12 : ELEVATION_OFFSET;
    this.target = {
      pos: new THREE.Vector3(pos.x, pos.y + elev, this.home.z),
      lookY: pos.y,
      zoom
    };
  }

  resetZoom(): void {
    this.target = {
      pos: this.home.clone(),
      lookY: this.home.y - ELEVATION_OFFSET,
      zoom: 1
    };
  }

  update(dt: number): void {
    const k = 1 - Math.exp(-5 * dt);
    this.cur.pos.lerp(this.target.pos, k);
    this.cur.lookY += (this.target.lookY - this.cur.lookY) * k;
    this.cur.zoom += (this.target.zoom - this.cur.zoom) * k;
    this.applyCamera();
  }
}
