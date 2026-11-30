import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { CameraController } from '../utils/CameraController';

export interface CycleWeights {
  day: number;
  dusk: number;
  night: number;
}

/**
 * Scène 3D complète (renderer, caméra, lumières, fonds jour/crépuscule/nuit,
 * étoiles, cycle jour/nuit). Seul module avec main.ts à orchestrer le rendu ;
 * main.ts manipule la scène via cette classe sans toucher Three.js.
 */
export class WorldScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly cam: CameraController;
  readonly clock = new THREE.Clock();

  private readonly skyColor = new THREE.Color(0x071617);
  private readonly cDaySky = new THREE.Color(0x2f80ed);
  private readonly cDuskSky = new THREE.Color(0x362430);
  private readonly cNightSky = new THREE.Color(0x071617);
  private readonly ambLight = new THREE.AmbientLight(0xeef0dc, 0.92);
  private readonly dirLight = new THREE.DirectionalLight(0xffe5ae, 1.15);
  private bgMats: { day: THREE.MeshBasicMaterial; dusk: THREE.MeshBasicMaterial; night: THREE.MeshBasicMaterial } | null = null;
  private bgMeshes: { day: THREE.Mesh; dusk: THREE.Mesh; night: THREE.Mesh } | null = null;
  private readonly starGroup = new THREE.Group();
  private readonly stars: { sprite: THREE.Sprite; phase: number; speed: number; baseScale: number }[] = [];

  constructor(app: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    app.appendChild(this.renderer.domElement);

    this.scene.background = this.skyColor;
    this.cam = new CameraController(window.innerWidth / window.innerHeight);
    this.scene.add(this.cam.camera);

    this.scene.add(this.ambLight);
    this.dirLight.position.set(3, 7, 8);
    this.scene.add(this.dirLight);

    const starTex = WorldScene.makeStarTexture();
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.SpriteMaterial({
        map: starTex,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const sp = new THREE.Sprite(mat);
      sp.position.set((Math.random() - 0.5) * 14, 2.6 + Math.random() * 4.5, -6.5);
      const baseScale = 0.14 + Math.random() * 0.24;
      sp.scale.set(baseScale, baseScale, 1);
      this.starGroup.add(sp);
      this.stars.push({ sprite: sp, phase: Math.random() * Math.PI * 2, speed: 1.2 + Math.random() * 2.2, baseScale });
    }
    this.scene.add(this.starGroup);
  }

  private static makeStarTexture(): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 0.5, 32, 32, 26);
    grad.addColorStop(0, 'rgba(255,248,214,1)');
    grad.addColorStop(0.25, 'rgba(235,205,128,0.62)');
    grad.addColorStop(0.55, 'rgba(200,162,75,0.18)');
    grad.addColorStop(1, 'rgba(200,162,75,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    // Crisp 4-point gilded Art Deco diamond star glint
    ctx.fillStyle = 'rgba(252,240,196,0.95)';
    ctx.beginPath();
    ctx.moveTo(32, 6);
    ctx.quadraticCurveTo(33.5, 30.5, 58, 32);
    ctx.quadraticCurveTo(33.5, 33.5, 32, 58);
    ctx.quadraticCurveTo(30.5, 33.5, 6, 32);
    ctx.quadraticCurveTo(30.5, 30.5, 32, 6);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  /** Charge les 3 fonds (jour / crépuscule / nuit) et les ajoute à la scène. */
  async loadBackground(): Promise<void> {
    const [bgDayTex, bgDuskTex, bgNightTex] = await Promise.all([
      ArtLoader.texture('background_day'),
      ArtLoader.texture('background_dusk'),
      ArtLoader.texture('background')
    ]);
    const mk = (map: THREE.Texture, opacity: number, z: number): { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial } => {
      const mat = new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
      mesh.position.set(0, 0, z);
      this.scene.add(mesh);
      return { mesh, mat };
    };
    const day = mk(bgDayTex, 0, -8.2);
    const dusk = mk(bgDuskTex, 0, -8.1);
    const night = mk(bgNightTex, 1, -8.0);
    this.bgMats = { day: day.mat, dusk: dusk.mat, night: night.mat };
    this.bgMeshes = { day: day.mesh, dusk: dusk.mesh, night: night.mesh };
    this.fitBackground();
  }

  fitBackground(): void {
    if (!this.bgMeshes) return;
    const viewW = this.cam.halfW * 2;
    const viewH = this.cam.halfH * 2;
    const imgAspect = 16 / 9;
    let bw = viewW;
    let bh = bw / imgAspect;
    if (bh < viewH) {
      bh = viewH;
      bw = bh * imgAspect;
    }
    const sx = bw * 1.06;
    const sy = bh * 1.06;
    const by = this.cam.camera.position.y * 0.55;
    for (const m of [this.bgMeshes.day, this.bgMeshes.dusk, this.bgMeshes.night]) {
      m.scale.set(sx, sy, 1);
      m.position.x = 0;
      m.position.y = by;
    }
  }

  resize(): void {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.cam.resize(window.innerWidth / window.innerHeight);
    this.fitBackground();
  }

  /** Fonds crossfadés + ciel + lumières + étoiles selon les poids du cycle. */
  updateCycle(w: CycleWeights, reducedMotion: boolean, elapsed: number): void {
    if (this.bgMats && this.bgMeshes) {
      this.bgMats.day.opacity = w.day;
      this.bgMats.dusk.opacity = w.dusk;
      this.bgMats.night.opacity = w.night;
      this.bgMeshes.day.visible = w.day > 0.005;
      this.bgMeshes.dusk.visible = w.dusk > 0.005;
      this.bgMeshes.night.visible = w.night > 0.005;
    }

    this.skyColor.setRGB(
      this.cDaySky.r * w.day + this.cDuskSky.r * w.dusk + this.cNightSky.r * w.night,
      this.cDaySky.g * w.day + this.cDuskSky.g * w.dusk + this.cNightSky.g * w.night,
      this.cDaySky.b * w.day + this.cDuskSky.b * w.dusk + this.cNightSky.b * w.night
    );

    this.ambLight.intensity = 0.85 * w.night + 0.96 * w.dusk + 1.15 * w.day;
    this.ambLight.color.setRGB(
      0.82 * w.night + 1.0 * w.dusk + 0.98 * w.day,
      0.88 * w.night + 0.82 * w.dusk + 0.99 * w.day,
      1.0 * w.night + 0.85 * w.dusk + 1.0 * w.day
    );
    this.dirLight.intensity = 1.05 * w.night + 1.18 * w.dusk + 1.32 * w.day;
    this.dirLight.color.setRGB(
      0.95 * w.night + 1.0 * w.dusk + 1.0 * w.day,
      0.90 * w.night + 0.78 * w.dusk + 0.97 * w.day,
      0.78 * w.night + 0.62 * w.dusk + 0.90 * w.day
    );

    // Twinkling stars fade cleanly in at dusk/night and vanish during bright day
    const starVis = Math.min(1, w.night + w.dusk * 0.35);
    this.starGroup.visible = starVis > 0.02;
    if (this.starGroup.visible) {
      for (const st of this.stars) {
        const pulse = reducedMotion ? 0.75 : 0.55 + Math.sin(elapsed * st.speed + st.phase) * 0.45;
        (st.sprite.material as THREE.SpriteMaterial).opacity = pulse * 0.85 * starVis;
        if (!reducedMotion) {
          const sc = st.baseScale * (0.85 + pulse * 0.35);
          st.sprite.scale.set(sc, sc, 1);
        }
      }
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.cam.camera);
  }
}
