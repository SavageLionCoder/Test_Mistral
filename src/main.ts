import * as THREE from 'three';
import { GameManager } from './core/GameManager';
import { TimeSystem } from './core/TimeSystem';
import { SaveSystem } from './core/SaveSystem';
import { ArtLoader } from './utils/ArtLoader';
import { CameraController } from './utils/CameraController';
import { InputRaycaster } from './utils/InputRaycaster';
import { Building } from './world/Building';
import { setWorldReducedMotion } from './world/Resident';
import { QuestSystem } from './systems/QuestSystem';
import { IncidentSystem } from './systems/IncidentSystem';
import { InvestigationController } from './systems/InvestigationController';
import { UI } from './ui/UI';
import { TitleScreen } from './ui/TitleScreen';
import { Tutorial } from './ui/Tutorial';
import { initLiveUpdate } from './updater';
import { applySettings, loadSettings, saveSettings } from './core/GameConfig';
import type { Settings } from './core/GameConfig';
import { setSfxEnabled, sfx, haptic } from './audio';
import type { BuildingData, CaseData, QuestData, ResidentData } from './core/types';

function makeStarTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 0.5, 32, 32, 26);
  grad.addColorStop(0, 'rgba(255,253,235,1)');
  grad.addColorStop(0.22, 'rgba(255,240,185,0.65)');
  grad.addColorStop(0.55, 'rgba(180,215,255,0.18)');
  grad.addColorStop(1, 'rgba(180,215,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  // Delicate tapered 4-point diamond star glint
  ctx.fillStyle = 'rgba(255,255,248,0.92)';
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

async function init(): Promise<void> {
  const app = document.getElementById('app') as HTMLElement;

  const loading = document.createElement('div');
  loading.id = 'loading';
  loading.innerHTML =
    '<img src="' + ArtLoader.base() + 'sprites/logo.png" alt="Le Concierge" /><p>Chargement des Lilas…</p>';
  app.appendChild(loading);

  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  app.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const skyColor = new THREE.Color(0x0d1b3e);
  scene.background = skyColor;

  const aspect = window.innerWidth / window.innerHeight;
  const cam = new CameraController(aspect);
  scene.add(cam.camera);

  const ambLight = new THREE.AmbientLight(0xdce8ff, 0.92);
  scene.add(ambLight);
  const dirLight = new THREE.DirectionalLight(0xffe8b8, 1.15);
  dirLight.position.set(3, 7, 8);
  scene.add(dirLight);

  // Full-bleed responsive twilight cityscape background (16:9 image scaled with cover fit!)
  const bgTex = await ArtLoader.texture('background');
  const bgMat = new THREE.MeshBasicMaterial({ map: bgTex, color: new THREE.Color(0xffffff) });
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bgMat);
  bg.position.set(0, 0, -8);
  scene.add(bg);

  function fitBackground(): void {
    const viewW = cam.halfW * 2;
    const viewH = cam.halfH * 2;
    const imgAspect = 16 / 9;
    let bw = viewW;
    let bh = bw / imgAspect;
    if (bh < viewH) {
      bh = viewH;
      bw = bh * imgAspect;
    }
    // Slight extra margin so camera zoom never reveals empty edges
    bg.scale.set(bw * 1.06, bh * 1.06, 1);
    bg.position.set(0, cam.camera.position.y * 0.65, -8);
  }
  fitBackground();

  // Animated twinkling sky stars overlay
  const starTex = makeStarTexture();
  const stars: { sprite: THREE.Sprite; phase: number; speed: number; baseScale: number }[] = [];
  const starGroup = new THREE.Group();
  for (let i = 0; i < 36; i++) {
    const mat = new THREE.SpriteMaterial({
      map: starTex,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const sp = new THREE.Sprite(mat);
    const sx = (Math.random() - 0.5) * 14;
    const sy = 2.0 + Math.random() * 4.5;
    sp.position.set(sx, sy, -6.5);
    const baseScale = 0.14 + Math.random() * 0.24;
    sp.scale.set(baseScale, baseScale, 1);
    starGroup.add(sp);
    stars.push({
      sprite: sp,
      phase: Math.random() * Math.PI * 2,
      speed: 1.2 + Math.random() * 2.2,
      baseScale
    });
  }
  scene.add(starGroup);

  const gm = new GameManager();
  const [residents, questList, caseList, buildingData] = await Promise.all([
    ArtLoader.data<ResidentData[]>('residents.json'),
    ArtLoader.data<QuestData[]>('quests.json'),
    ArtLoader.data<CaseData[]>('cases.json'),
    ArtLoader.data<BuildingData>('building.json')
  ]);
  gm.residents = residents;
  gm.quests = questList;
  gm.cases = caseList;
  gm.building = buildingData;

  const building = new Building();
  await building.build(buildingData, residents);
  scene.add(building.group);

  const ui = new UI();
  ui.build(app);
  loading.remove();

  const questSystem = new QuestSystem(building);
  const incidentSystem = new IncidentSystem(building, questSystem);
  const investigation = new InvestigationController(cam, questSystem);
  const time = new TimeSystem(() => gm.nextDay());

  let settings = loadSettings();
  applySettings(settings);
  setSfxEnabled(settings.sfx);
  setWorldReducedMotion(settings.reducedMotion);

  const tutorial = new Tutorial(app);

  ui.init({
    onChoice: (p, c) => questSystem.resolveChoice(p, c),
    onInvestigate: (p) => questSystem.startInvestigation(p),
    onDismissSheet: () => questSystem.dismissSheet(),
    onSuspect: (i) => investigation.resolve(i),
    onClue: (i, text) => {
      sfx.clue();
      ui.showClue(text);
      ui.markClueRead(i);
    },
    onSpeed: () => {
      gm.setSpeed(gm.speed >= 2 ? 1 : 2);
      ui.refreshSpeed(gm);
      sfx.tap();
    },
    onMagnifier: () => {
      const p = questSystem.queue.find((x) => x.data.mystery);
      if (p) {
        questSystem.open(p);
        tutorial.onMysteryQueued();
      } else {
        ui.toast('Aucun mystère en attente.');
      }
    },
    onRestart: () => {
      SaveSystem.clear();
      location.reload();
    },
    onQuitToTitle: () => location.reload(),
    onResume: () => {
      gm.setPaused(false);
      ui.hidePauseMenu();
      ui.refreshPause(gm);
    },
    onPauseMenuOpen: () => {
      gm.setPaused(true);
      ui.refreshPause(gm);
    },
    onSettingsChanged: (s: Settings) => {
      settings = s;
      saveSettings(s);
      applySettings(s);
      setSfxEnabled(s.sfx);
      setWorldReducedMotion(s.reducedMotion);
    }
  });
  ui.onSheetOpened = () => tutorial.onSheetOpened();

  void initLiveUpdate().then((apk) => {
    if (apk) ui.toast('Nouvelle version disponible : build ' + apk.build + ' (Réglages → Télécharger l’APK)');
  });

  questSystem.onQueueChanged = () => {
    ui.setEmpty(questSystem.queue.length === 0);
    const mysteries = questSystem.queue.filter((p) => p.data.mystery).length;
    ui.refreshMysteries(mysteries);
    if (mysteries > 0) tutorial.onMysteryQueued();
  };
  questSystem.onFirstQuest = () => tutorial.onFirstQuest();

  const syncEvolution = () => {
    const tier = gm.getBuildingTier();
    building.applyEvolution(tier, (id) => gm.getTrust(id));
    ui.setTier(tier);
  };

  gm.on('gauges', () => ui.refreshGauges(gm));
  gm.on('day', () => ui.setDay(gm.day, true));
  gm.on('evolution', syncEvolution);
  gm.on('gameover', () => {
    sfx.gameover();
    haptic([80, 60, 80, 60, 120]);
    ui.showGameOver(gm);
  });

  new InputRaycaster(cam.camera, renderer.domElement, building.hitboxes(), (obj) => {
    const apt = building.apartments.find((a) => a.hitbox === obj);
    if (apt) questSystem.openFromApartment(apt);
  });

  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    cam.resize(window.innerWidth / window.innerHeight);
    fitBackground();
  });

  // Écran titre par-dessus ; le jeu démarre en pause derrière, révélant l'immeuble illuminé.
  gm.setPaused(true);
  ui.setHudVisible(false);
  syncEvolution();
  const title = new TitleScreen();
  title.build(app, {
    hasSave: SaveSystem.load() != null,
    best: SaveSystem.getBest(),
    buildingName: buildingData.name
  });
  let started = false;
  title.init({
    onContinue: () => start(false),
    onNewGame: () => start(true),
    onSettings: () => ui.showSettings(false)
  });

  function start(newGame: boolean): void {
    if (started) return;
    started = true;
    if (newGame) SaveSystem.clear();
    title.hide();
    ui.setHudVisible(true);
    if (!newGame) gm.load();
    gm.setPaused(false);
    syncEvolution();
    ui.refreshGauges(gm);
    ui.setDay(gm.day, true);
    ui.refreshPause(gm);
    ui.refreshSpeed(gm);
    ui.refreshMysteries(0);
    ui.setEmpty(true);
    if (!Tutorial.isDone()) tutorial.start();
  }

  let lastNightState = true;
  const clock = new THREE.Clock();
  function animate(): void {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);
    const elapsed = clock.elapsedTime;
    if (!gm.paused && !gm.gameOver) {
      const sdt = dt * gm.speed;
      time.update(sdt);
      questSystem.update(sdt);
      incidentSystem.update(sdt);
    }
    cam.update(dt);
    building.animate(elapsed, dt);

    // Smooth cozy twilight-to-midnight sky modulation (keeps mockup's magical starry night vibe!)
    const nightPhase = Math.sin(time.progress * Math.PI); // 0 -> 1 -> 0
    const bgLight = 0.88 + (1 - nightPhase) * 0.16;
    bgMat.color.setRGB(bgLight * 0.97, bgLight * 0.99, Math.min(1.06, bgLight * 1.04));

    const isNightView = time.isNight || time.progress < 0.2;
    if (isNightView !== lastNightState) {
      lastNightState = isNightView;
      building.setDaylight(isNightView);
      ui.setDay(gm.day, isNightView);
    }

    // Gentle twinkling stars
    if (!settings.reducedMotion) {
      for (const st of stars) {
        const pulse = 0.55 + Math.sin(elapsed * st.speed + st.phase) * 0.45;
        (st.sprite.material as THREE.SpriteMaterial).opacity = pulse * (isNightView ? 0.85 : 0.45);
        const sc = st.baseScale * (0.85 + pulse * 0.35);
        st.sprite.scale.set(sc, sc, 1);
      }
    }

    ui.updateBubbles(questSystem.queue, cam.camera, renderer.domElement);
    renderer.render(scene, cam.camera);
  }
  animate();
}

void init();
