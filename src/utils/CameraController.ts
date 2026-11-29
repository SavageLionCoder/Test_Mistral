import * as THREE from 'three';

export class CameraController {
  camera: THREE.OrthographicCamera;
  halfH = 4.4;
  halfW = 6.0;
  private home = new THREE.Vector3(0, 0.35, 12);
  private cur = { pos: new THREE.Vector3(0, 0.35, 12), zoom: 1 };
  private target = { pos: new THREE.Vector3(0, 0.35, 12), zoom: 1 };

  constructor(aspect: number) {
    this.computeFrustum(aspect);
    this.camera = new THREE.OrthographicCamera(
      -this.halfW,
      this.halfW,
      this.halfH,
      -this.halfH,
      0.1,
      100
    );
    this.camera.position.copy(this.cur.pos);
    this.camera.lookAt(0, this.cur.pos.y, 0);
  }

  private computeFrustum(aspect: number): void {
    const safeAspect = Math.max(aspect, 0.35);
    // Ensure building (~5.04 wide) + streetlamps fit comfortably on portrait phones,
    // while showing the lush panoramic cityscape on landscape/desktop.
    const minHalfW = safeAspect < 0.85 ? 3.24 : 4.6;
    const baseHalfH = safeAspect < 0.85 ? 4.6 : 4.25;
    this.halfH = Math.max(baseHalfH, minHalfW / safeAspect);
    this.halfW = this.halfH * safeAspect;
    // Frame building nicely between top HUD and bottom crosswalk CTA
    this.home.y = safeAspect < 0.85 ? 0.15 : 0.42;
    if (this.target.zoom === 1) {
      this.target.pos.y = this.home.y;
    }
  }

  resize(aspect: number): void {
    this.computeFrustum(aspect);
    this.camera.left = -this.halfW;
    this.camera.right = this.halfW;
    this.camera.top = this.halfH;
    this.camera.bottom = -this.halfH;
    this.camera.updateProjectionMatrix();
  }

  zoomTo(pos: THREE.Vector3, zoom: number): void {
    this.target = { pos: new THREE.Vector3(pos.x, pos.y, 12), zoom };
  }

  resetZoom(): void {
    this.zoomTo(this.home, 1);
  }

  update(dt: number): void {
    const k = 1 - Math.exp(-5 * dt);
    this.cur.pos.lerp(this.target.pos, k);
    this.cur.zoom += (this.target.zoom - this.cur.zoom) * k;
    this.camera.position.copy(this.cur.pos);
    this.camera.zoom = this.cur.zoom;
    this.camera.updateProjectionMatrix();
  }
}
