import * as THREE from 'three';
import { ArtLoader } from '../utils/ArtLoader';
import { CameraController } from '../utils/CameraController';

export interface CycleWeights {
  day: number;
  dusk: number;
  night: number;
}

/**
 * Scène 3D complète (renderer PBR + ombres douces mobile, caméra perspective frontale,
 * éclairage hémisphère + soleil/lune + contre-jour chaud, fonds jour/crépuscule/nuit, étoiles).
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
  private readonly ambLight = new THREE.HemisphereLight(0xd9f0ec, 0x3b2a1c, 0.95);
  private readonly dirLight = new THREE.DirectionalLight(0xffe7b8, 1.55);
  private readonly fillLight = new THREE.DirectionalLight(0xffe1a8, 0.52);
  private bgMats: { day: THREE.MeshBasicMaterial; dusk: THREE.MeshBasicMaterial; night: THREE.MeshBasicMaterial } | null = null;
  private bgMeshes: { day: THREE.Mesh; dusk: THREE.Mesh; night: THREE.Mesh } | null = null;
  private readonly starGroup = new THREE.Group();
  private readonly stars: { sprite: THREE.Sprite; phase: number; speed: number; baseScale: number }[] = [];

  constructor(app: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    if (this.renderer.shadowMap) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    app.appendChild(this.renderer.domElement);

    this.scene.background = this.skyColor;
    this.cam = new CameraController(window.innerWidth / window.innerHeight);
    this.scene.add(this.cam.camera);

    this.scene.add(this.ambLight);
    this.dirLight.position.set(4.5, 8.5, 9.5);
    this.dirLight.castShadow = true;
    if (this.dirLight.shadow) {
      this.dirLight.shadow.mapSize.width = 1024;
      this.dirLight.shadow.mapSize.height = 1024;
      this.dirLight.shadow.camera.near = 2;
      this.dirLight.shadow.camera.far = 26;
      this.dirLight.shadow.camera.left = -5.5;
      this.dirLight.shadow.camera.right = 5.5;
      this.dirLight.shadow.camera.top = 6.5;
      this.dirLight.shadow.camera.bottom = -4.5;
      this.dirLight.shadow.bias = -0.0008;
    }
    this.scene.add(this.dirLight);

    // Lumière de remplissage frontale chaude pour sculpter le mobilier et les personnages 3D
    this.fillLight.position.set(-4, 2.2, 10);
    this.scene.add(this.fillLight);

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
      sp.position.set((Math.random() - 0.5) * 18, 2.8 + Math.random() * 5.4, -7.2);
      const baseScale = 0.16 + Math.random() * 0.26;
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
    const day = mk(bgDayTex, 0, -9.2);
    const dusk = mk(bgDuskTex, 0, -9.1);
    const night = mk(bgNightTex, 1, -9.0);
    this.bgMats = { day: day.mat, dusk: dusk.mat, night: night.mat };
    this.bgMeshes = { day: day.mesh, dusk: dusk.mesh, night: night.mesh };
    this.fitBackground();
  }

  fitBackground(): void {
    if (!this.bgMeshes) return;
    // Compense la distance perspective entre le plan z=0 et le fond z=-9.1
    const camZ = Math.max(6, this.cam.camera.position.z);
    const depthScale = (camZ + 9.2) / camZ;
    const viewW = this.cam.halfW * 2 * depthScale;
    const viewH = this.cam.halfH * 2 * depthScale;
    const imgAspect = 16 / 9;
    let bw = viewW;
    let bh = bw / imgAspect;
    if (bh < viewH) {
      bh = viewH;
      bw = bh * imgAspect;
    }
    const sx = bw * 1.08;
    const sy = bh * 1.08;
    const by = this.cam.camera.position.y * 0.45;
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

  /** Fonds crossfadés + ciel + lumières PBR + étoiles selon les poids du cycle. */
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

    this.ambLight.intensity = 0.78 * w.night + 0.96 * w.dusk + 1.24 * w.day;
    this.ambLight.color.setRGB(
      0.55 * w.night + 0.95 * w.dusk + 0.98 * w.day,
      0.72 * w.night + 0.76 * w.dusk + 0.99 * w.day,
      0.84 * w.night + 0.80 * w.dusk + 1.0 * w.day
    );
    this.dirLight.intensity = 1.25 * w.night + 1.48 * w.dusk + 1.85 * w.day;
    this.dirLight.color.setRGB(
      0.94 * w.night + 1.0 * w.dusk + 1.0 * w.day,
      0.86 * w.night + 0.76 * w.dusk + 0.96 * w.day,
      0.72 * w.night + 0.58 * w.dusk + 0.88 * w.day
    );
    this.fillLight.intensity = 0.65 * w.night + 0.56 * w.dusk + 0.42 * w.day;

    const starVis = Math.max(0, Math.min(1, w.night + Math.max(0, w.dusk - 0.15) * 0.45));
    this.starGroup.visible = starVis > 0.03;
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
