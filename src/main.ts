import * as THREE from 'three';
import { GameManager } from './core/GameManager';
import { TimeSystem } from './core/TimeSystem';
import { SaveSystem } from './core/SaveSystem';
import { ArtLoader } from './utils/ArtLoader';
import { CameraController } from './utils/CameraController';
import { InputRaycaster } from './utils/InputRaycaster';
import { Building } from './world/Building';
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

async function init(): Promise<void> {
  const app = document.getElementById('app') as HTMLElement;

  const loading = document.createElement('div');
  loading.id = 'loading';
  loading.innerHTML =
    '<img src="' + ArtLoader.base() + 'sprites/logo.png" alt="Le Concierge" /><p>Chargement…</p>';
  app.appendChild(loading);

  const renderer = new THREE.WebGLRenderer({ antialias: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  app.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1026);

  const aspect = window.innerWidth / window.innerHeight;
  const cam = new CameraController(aspect);
  scene.add(cam.camera);

  scene.add(new THREE.AmbientLight(0xffffff, 0.9));
  const dir = new THREE.DirectionalLight(0xfff2cc, 1.2);
  dir.position.set(3, 6, 8);
  scene.add(dir);

  const bgTex = await ArtLoader.texture('background');
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.MeshBasicMaterial({ map: bgTex }));
  bg.position.set(0, 0, -8);
  scene.add(bg);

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

  const tutorial = new Tutorial(app);

  ui.init({
    onChoice: (p, c) => questSystem.resolveChoice(p, c),
    onInvestigate: (p) => questSystem.startInvestigation(p),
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
    }
  });
  ui.onSheetOpened = () => tutorial.onSheetOpened();

  void initLiveUpdate().then((apk) => {
    if (apk) ui.toast('Nouvelle version disponible : build ' + apk.build + ' (Réglages → Télécharger l’APK)');
  });

  questSystem.onQueueChanged = () => {
    ui.setEmpty(questSystem.queue.length === 0);
    if (questSystem.queue.some((p) => p.data.mystery)) tutorial.onMysteryQueued();
  };
  questSystem.onFirstQuest = () => tutorial.onFirstQuest();

  gm.on('gauges', () => ui.refreshGauges(gm));
  gm.on('day', () => ui.setDay(gm.day));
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
  });

  // Écran titre par-dessus ; le jeu démarre en pause derrière.
  gm.setPaused(true);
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
    if (!newGame) gm.load();
    ui.refreshGauges(gm);
    ui.setDay(gm.day);
    ui.refreshPause(gm);
    ui.refreshSpeed(gm);
    ui.setEmpty(true);
    gm.setPaused(false);
    if (!Tutorial.isDone()) tutorial.start();
  }

  const clock = new THREE.Clock();
  function animate(): void {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);
    if (!gm.paused && !gm.gameOver) {
      const sdt = dt * gm.speed;
      time.update(sdt);
      questSystem.update(sdt);
      incidentSystem.update(sdt);
    }
    cam.update(dt);
    building.animate(clock.elapsedTime);
    scene.background = new THREE.Color(time.isNight ? 0x070a18 : 0x0b1026);
    renderer.render(scene, cam.camera);
  }
  animate();
}

void init();
