import * as THREE from 'three';
import { GameManager } from './core/GameManager';
import { GameRules } from './core/GameRules';
import { TimeSystem } from './core/TimeSystem';
import { SaveSystem } from './core/SaveSystem';
import { ArtLoader } from './utils/ArtLoader';
import { CameraController } from './utils/CameraController';
import { InputRaycaster } from './utils/InputRaycaster';
import { Building } from './world/Building';
import { setWorldReducedMotion } from './world/Resident';
import { QuestSystem } from './systems/QuestSystem';
import { IncidentSystem } from './systems/IncidentSystem';
import { CouncilSystem } from './systems/CouncilSystem';
import { InvestigationController } from './systems/InvestigationController';
import { OccupancySystem } from './systems/OccupancySystem';
import { ContractSystem } from './systems/ContractSystem';
import { EconomySystem } from './systems/EconomySystem';
import { AllianceSystem } from './systems/AllianceSystem';
import { SpecialistSystem } from './systems/SpecialistSystem';
import { CommonAreaSystem } from './systems/CommonAreaSystem';
import { UI } from './ui/UI';
import type { AptView, AreaView, ContractView, ImmeubleView, LodgeItem, LodgeTab, SkillView } from './ui/UI';
import { TitleScreen } from './ui/TitleScreen';
import { Tutorial } from './ui/Tutorial';
import { initLiveUpdate } from './updater';
import { applySettings, loadSettings, saveSettings } from './core/GameConfig';
import type { Settings } from './core/GameConfig';
import { setSfxEnabled, sfx, haptic } from './audio';
import type {
  BuildingData,
  CaseData,
  ContractData,
  CouncilProposalData,
  QuestData,
  ResidentData,
  SkillTrackData
} from './core/types';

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

  // Full-bleed responsive Day / Dusk / Night Parisian cityscape layers (crossfaded smoothly!)
  const [bgDayTex, bgDuskTex, bgNightTex] = await Promise.all([
    ArtLoader.texture('background_day'),
    ArtLoader.texture('background_dusk'),
    ArtLoader.texture('background')
  ]);
  const bgDayMat = new THREE.MeshBasicMaterial({ map: bgDayTex, transparent: true, opacity: 0, depthWrite: false });
  const bgDuskMat = new THREE.MeshBasicMaterial({ map: bgDuskTex, transparent: true, opacity: 0, depthWrite: false });
  const bgNightMat = new THREE.MeshBasicMaterial({ map: bgNightTex, transparent: true, opacity: 1, depthWrite: false });

  const bgGeo = new THREE.PlaneGeometry(1, 1);
  const bgDay = new THREE.Mesh(bgGeo, bgDayMat);
  const bgDusk = new THREE.Mesh(bgGeo, bgDuskMat);
  const bgNight = new THREE.Mesh(bgGeo, bgNightMat);
  bgDay.position.set(0, 0, -8.2);
  bgDusk.position.set(0, 0, -8.1);
  bgNight.position.set(0, 0, -8.0);
  scene.add(bgDay, bgDusk, bgNight);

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
    const sx = bw * 1.06;
    const sy = bh * 1.06;
    const by = cam.camera.position.y * 0.55;
    for (const m of [bgDay, bgDusk, bgNight]) {
      m.scale.set(sx, sy, 1);
      m.position.x = 0;
      m.position.y = by;
    }
  }
  fitBackground();

  // Animated twinkling sky stars overlay (fades out cleanly during bright daytime!)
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
    const sy = 2.6 + Math.random() * 4.5;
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
  const [residents, caseList, buildingData, councilList, contractList, skillList, poolList, questIndex] =
    await Promise.all([
      ArtLoader.data<ResidentData[]>('residents.json'),
      ArtLoader.data<CaseData[]>('cases.json'),
      ArtLoader.data<BuildingData>('building.json'),
      ArtLoader.data<CouncilProposalData[]>('council.json'),
      ArtLoader.data<ContractData[]>('contracts.json'),
      ArtLoader.data<SkillTrackData[]>('skills.json'),
      ArtLoader.data<ResidentData[]>('residents_pool.json'),
      ArtLoader.data<string[]>('quests/index.json')
    ]);
  const questList = (await Promise.all(questIndex.map((f) => ArtLoader.data<QuestData[]>('quests/' + f)))).flat();
  gm.residents = residents;
  gm.quests = questList;
  gm.poolQuests = GameRules.poolQuests(questList);
  gm.cases = caseList;
  gm.building = buildingData;
  gm.councilProposals = councilList;
  const skillTracks = skillList;

  const building = new Building();
  await building.build(buildingData, residents);
  scene.add(building.group);

  const ui = new UI();
  ui.build(app);
  loading.remove();

  const questSystem = new QuestSystem(building);
  const incidentSystem = new IncidentSystem(building, questSystem);
  const investigation = new InvestigationController(cam, questSystem);
  const councilSystem = new CouncilSystem();
  const occupancy = new OccupancySystem(building, questSystem);
  occupancy.setPool(poolList);
  const contracts = new ContractSystem();
  contracts.setData(contractList);
  const economy = new EconomySystem(building, questSystem);
  const alliances = new AllianceSystem();
  const specialists = new SpecialistSystem(questSystem);
  const commonAreas = new CommonAreaSystem(questSystem);
  councilSystem.blocBonus = () => alliances.blocBonus();
  const time = new TimeSystem(() => {
    gm.nextDay();
    questSystem.onNewDay();
    occupancy.onNewDay();
    economy.onNewDay();
    specialists.onNewDay();
    commonAreas.onNewDay();
    contracts.onNewDay();
    councilSystem.onNewDay();
    refreshConciergeBadge();
  });
  councilSystem.onMeetingDue = () => openLodge('council');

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
    },
    onConcierge: (tab) => openLodge(tab),
    onPostpone: (p) => questSystem.postpone(p),
    onContractChoose: (id) => {
      contracts.choose(id);
      openLodge('agenda');
    },
    onRound: (areaId) => {
      if (commonAreas.doRound(areaId)) ui.showImmeuble(immeubleView());
    },
    onCallSpecialist: (kind) => {
      if (specialists.call(kind)) ui.showPhone(lodgeItems());
    },
    onTakeLoan: () => {
      if (economy.takeLoan()) ui.showPhone(lodgeItems());
    },
    onRevealClue: () => {
      if (gm.skillLevel('enquete') >= 3 && gm.useFreeSkillToday()) {
        const missing = gm.cases.find((c) => c.clue && !gm.clues.some((x) => x.startsWith(c.clue!)));
        gm.addClue(missing?.clue ?? 'Un nouveau témoignage émerge dans le hall.');
        ui.toast('🔍 Indice révélé ! (' + gm.clues.length + ' au total)');
        ui.setClues(gm.clues, true);
        if (ui.openTab === 'clues') ui.showLodge('clues');
      } else {
        ui.toast('Nécessite Enquêteur niv. 3 (1 utilisation/jour).');
      }
    },
    onCouncilPropose: (id) => councilSystem.propose(id),
    onLodgeClose: () => {
      councilSystem.endMeeting();
      ui.hideLodge();
      gm.setPaused(false);
      ui.refreshPause(gm);
    },
    onLodgeOpen: (p) => {
      ui.hideLodge();
      questSystem.open(p);
    }
  });
  ui.onSheetOpened = () => {
    tutorial.onSheetOpened();
    ui.hideLodge();
  };

  const lodgeItems = (): LodgeItem[] =>
    questSystem.queue.map((p) => ({
      quest: p,
      who: p.apartment?.resident?.name ?? '?',
      aptLabel: p.apartment ? building.labelOf(p.apartment) : '—',
      mystery: p.data.mystery,
      urgent: (p.apartment?.criticality ?? 0) > 0.65
    }));

  function openLodge(tab: LodgeTab): void {
    gm.setPaused(true);
    ui.refreshPause(gm);
    sfx.tap();
    ui.setContract(contractView());
    ui.setClues(gm.clues, gm.skillLevel('enquete') >= 3);
    if (tab === 'agenda') {
      ui.showAgenda({ day: gm.day, phase: time.cycleWeights.phase, progress: time.progress }, lodgeItems());
    } else if (tab === 'phone') {
      ui.showPhone(lodgeItems());
    } else if (tab === 'council') {
      ui.showCouncil(councilSystem.view());
    } else if (tab === 'immeuble') {
      ui.showImmeuble(immeubleView());
    } else {
      ui.showLodge('clues');
    }
  }

  function contractView(): ContractView {
    const offered = gm.contract.offered
      .map((id) => contractList.find((c) => c.id === id))
      .filter((c): c is ContractData => !!c);
    const active = gm.contract.active;
    const activeDef = active ? contractList.find((c) => c.id === active.id) : undefined;
    return {
      offered,
      active: active && activeDef ? { def: activeDef, progress: contracts.currentProgress() } : null
    };
  }

  function immeubleView(): ImmeubleView {
    const apartments: AptView[] = building.apartments.map((apt) => ({
      label: building.labelOf(apt),
      name: apt.resident?.name ?? '—',
      status: gm.getApartmentStatus(apt.index),
      trust: apt.resident ? gm.getTrust(apt.resident.id) : 0,
      hasQuest: !!apt.activeQuest
    }));
    const areas: AreaView[] = (gm.building.commonAreas ?? []).map((a) => ({
      id: a.id,
      name: a.name,
      condition: gm.commonAreas[a.id] ?? a.condition
    }));
    const skills: SkillView[] = skillTracks.map((t) => {
      const xp = GameRules.skillXp(gm.skills, t.id);
      const level = GameRules.skillLevel(xp);
      const next = t.levels[level] ?? null;
      return {
        id: t.id,
        name: t.name,
        icon: t.icon,
        level,
        xp,
        nextXp: next ? next.xp : null,
        nextLabel: next ? next.label : null
      };
    });
    return { apartments, areas, skills };
  }

  function refreshConciergeBadge(): void {
    ui.refreshConciergeBadge(councilSystem.isMeetingDue() || gm.contract.offered.length > 0 || gm.specialists.length > 0);
  }

  function refreshImmeubleIfOpen(): void {
    if (ui.openTab === 'immeuble') ui.showImmeuble(immeubleView());
  }

  void initLiveUpdate().then((apk) => {
    if (apk) ui.toast('Nouvelle version disponible : build ' + apk.build + ' (Réglages → Télécharger l’APK)');
  });

  questSystem.onQueueChanged = () => {
    ui.setEmpty(questSystem.queue.length === 0);
    const mysteries = questSystem.queue.filter((p) => p.data.mystery).length;
    ui.refreshMysteries(mysteries);
    ui.refreshLodgeItems(lodgeItems());
    refreshConciergeBadge();
    if (mysteries > 0) tutorial.onMysteryQueued();
  };
  questSystem.onFirstQuest = () => tutorial.onFirstQuest();
  questSystem.onQuestResolved = (p, c) => {
    alliances.onQuestResolved(p, c);
    contracts.onQuestResolved();
    if (p.data.id === 'cambriolage' && c) {
      gm.addClue('Cambriolage pendant des vacances : serrure forcée, rien de volé.');
    }
    ui.setContract(contractView());
    refreshConciergeBadge();
    gm.save();
  };
  contracts.onChanged = () => {
    ui.setContract(contractView());
    refreshConciergeBadge();
  };

  const syncEvolution = () => {
    const tier = gm.getBuildingTier();
    building.applyEvolution(tier, (id) => gm.getTrust(id));
    ui.setTier(tier);
  };

  gm.on('gauges', () => ui.refreshGauges(gm));
  gm.on('day', () => ui.setDay(gm.day, time.cycleWeights.phase));
  gm.on('evolution', syncEvolution);
  gm.on('council', () => {
    councilSystem.syncEscalation();
    ui.refreshCouncil(councilSystem.view());
    refreshConciergeBadge();
  });
  gm.on('ap', () => ui.refreshAp(gm));
  gm.on('clues', () => ui.setClues(gm.clues, gm.skillLevel('enquete') >= 3));
  gm.on('skills', refreshImmeubleIfOpen);
  gm.on('occupancy', refreshImmeubleIfOpen);
  gm.on('common', refreshImmeubleIfOpen);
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
    ui.setDay(gm.day, time.cycleWeights.phase);
    ui.refreshPause(gm);
    ui.refreshSpeed(gm);
    ui.refreshMysteries(0);
    councilSystem.syncEscalation();
    occupancy.init();
    commonAreas.init();
    ui.refreshAp(gm);
    ui.setContract(contractView());
    ui.setClues(gm.clues, gm.skillLevel('enquete') >= 3);
    refreshConciergeBadge();
    ui.hideLodge();
    ui.setEmpty(true);
    if (!Tutorial.isDone()) tutorial.start();
  }

  let lastPhase = time.cycleWeights.phase;
  const clock = new THREE.Clock();
  const cDaySky = new THREE.Color(0x2f80ed);
  const cDuskSky = new THREE.Color(0x3a2f6e);
  const cNightSky = new THREE.Color(0x0d1b3e);

  function animate(): void {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.1);
    const elapsed = clock.elapsedTime;
    if (!gm.paused && !gm.gameOver) {
      const sdt = dt * gm.speed;
      time.update(sdt);
      questSystem.update(sdt, time.cycleWeights.phase);
      incidentSystem.update(sdt);
      occupancy.updatePhase(time.cycleWeights.phase);
    }
    cam.update(dt);
    building.animate(elapsed, dt);

    // Continuous smooth Day / Dusk / Night background & scene lighting cycle
    const w = time.cycleWeights;
    bgDayMat.opacity = w.day;
    bgDuskMat.opacity = w.dusk;
    bgNightMat.opacity = w.night;
    bgDay.visible = w.day > 0.005;
    bgDusk.visible = w.dusk > 0.005;
    bgNight.visible = w.night > 0.005;

    skyColor.setRGB(
      cDaySky.r * w.day + cDuskSky.r * w.dusk + cNightSky.r * w.night,
      cDaySky.g * w.day + cDuskSky.g * w.dusk + cNightSky.g * w.night,
      cDaySky.b * w.day + cDuskSky.b * w.dusk + cNightSky.b * w.night
    );

    // Ambient & directional light shift with sun/moon cycle
    ambLight.intensity = 0.85 * w.night + 0.96 * w.dusk + 1.15 * w.day;
    ambLight.color.setRGB(
      0.82 * w.night + 1.0 * w.dusk + 0.98 * w.day,
      0.88 * w.night + 0.82 * w.dusk + 0.99 * w.day,
      1.0 * w.night + 0.85 * w.dusk + 1.0 * w.day
    );
    dirLight.intensity = 1.05 * w.night + 1.18 * w.dusk + 1.32 * w.day;
    dirLight.color.setRGB(
      0.95 * w.night + 1.0 * w.dusk + 1.0 * w.day,
      0.90 * w.night + 0.78 * w.dusk + 0.97 * w.day,
      0.78 * w.night + 0.62 * w.dusk + 0.90 * w.day
    );

    building.setCycleLighting(w.day, w.dusk, w.night);

    if (w.phase !== lastPhase) {
      lastPhase = w.phase;
      ui.setDay(gm.day, w.phase);
    }
    ui.setDayProgress(time.progress, w.phase);

    // Twinkling stars fade cleanly in at dusk/night and vanish during bright day
    const starVis = Math.min(1, w.night + w.dusk * 0.35);
    starGroup.visible = starVis > 0.02;
    if (starGroup.visible) {
      for (const st of stars) {
        const pulse = settings.reducedMotion ? 0.75 : 0.55 + Math.sin(elapsed * st.speed + st.phase) * 0.45;
        (st.sprite.material as THREE.SpriteMaterial).opacity = pulse * 0.85 * starVis;
        if (!settings.reducedMotion) {
          const sc = st.baseScale * (0.85 + pulse * 0.35);
          st.sprite.scale.set(sc, sc, 1);
        }
      }
    }

    ui.updateBubbles(questSystem.queue, cam.camera, renderer.domElement);
    ui.refreshAgendaProgress(time.progress, time.cycleWeights.phase, gm.day);
    renderer.render(scene, cam.camera);
  }
  animate();
}

void init();

