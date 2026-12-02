import { GameManager } from './core/GameManager';
import { GameRules } from './core/GameRules';
import { AdminStats, snapshotFromManager, snapshotFromSave } from './core/AdminStats';
import type { AdminData } from './core/AdminStats';
import { TimeSystem } from './core/TimeSystem';
import { SaveSystem } from './core/SaveSystem';
import { commonAreaLabel } from './core/specialQuests';
import { ArtLoader } from './utils/ArtLoader';
import { WorldScene } from './world/WorldScene';
import { InputRaycaster } from './utils/InputRaycaster';
import { Building } from './world/Building';
import { setWorldReducedMotion } from './world/Resident';
import { QuestSystem } from './systems/QuestSystem';
import type { PendingQuest } from './systems/QuestSystem';
import { IncidentSystem } from './systems/IncidentSystem';
import { CouncilSystem } from './systems/CouncilSystem';
import { InvestigationController } from './systems/InvestigationController';
import { OccupancySystem } from './systems/OccupancySystem';
import { LifeSimSystem } from './systems/LifeSimSystem';
import { LifeRules } from './core/LifeRules';
import { ContractSystem } from './systems/ContractSystem';
import { EconomySystem } from './systems/EconomySystem';
import { AllianceSystem } from './systems/AllianceSystem';
import { SpecialistSystem } from './systems/SpecialistSystem';
import { ScheduleSystem } from './systems/ScheduleSystem';
import { CommonAreaSystem } from './systems/CommonAreaSystem';
import { BuildingLevelSystem } from './systems/BuildingLevelSystem';
import { BuildingEventSystem } from './systems/BuildingEventSystem';
import { BalanceSession } from './systems/BalanceSession';
import { UI } from './ui/UI';
import { refreshHud } from './ui/HudRefresh';
import type { AptView, AreaView, ContractView, ImmeubleView, LodgeItem, LodgeTab, PlanningDayView, ScheduleEntryView, SkillView } from './ui/UI';
import { TitleScreen } from './ui/TitleScreen';
import { contractView, makePlanningViews } from './ui/ViewFactories';
import { immeubleViewOf, lodgeUpgradesView } from './ui/ImmeubleViews';
import { LodgeUpgrades } from './core/LodgeUpgrades';
import { ScenarioRules } from './core/ScenarioRules';
import type { ScenarioData } from './core/ScenarioRules';
import type { LodgeUpgradeData } from './core/LodgeUpgrades';
import { ResidentDraft } from './core/ResidentDraft';
import { Tutorial } from './ui/Tutorial';
import { initLiveUpdate } from './updater';
import { applySettings, CONFIG, loadSettings, saveSettings } from './core/GameConfig';
import type { Settings } from './core/GameConfig';
import { setSfxEnabled, sfx, haptic } from './audio';
import type {
  BuildingData, BuildingEventData, CaseData, ContractData, CouncilProposalData, MaintenanceTaskData,
  PlanningSlotId, QuestData, ResidentData, ScheduledEntry, SkillTrackData, TutorialStepData
} from './core/types';

async function init(): Promise<void> {
  const app = document.getElementById('app') as HTMLElement;

  const loading = document.createElement('div');
  loading.id = 'loading';
  loading.innerHTML =
    '<img src="' + ArtLoader.base() + 'sprites/logo.png" alt="Le Concierge" /><p>Chargement des Lilas…</p>';
  app.appendChild(loading);

  const world = new WorldScene(app);
  await world.loadBackground();

  const gm = new GameManager();
  const [residents, caseList, buildingData, councilList, contractList, skillList, poolList, questIndex, tutorialSteps, maintenanceList, poolQuestListA, poolQuestListB, conciergeQuestList, eventList, lodgeUpgradeList, scenarioList] =
    await Promise.all([
      ArtLoader.data<ResidentData[]>('residents.json'),
      ArtLoader.data<CaseData[]>('cases.json'),
      ArtLoader.data<BuildingData>('building.json'),
      ArtLoader.data<CouncilProposalData[]>('council.json'),
      ArtLoader.data<ContractData[]>('contracts.json'),
      ArtLoader.data<SkillTrackData[]>('skills.json'),
      ArtLoader.data<ResidentData[]>('residents_pool.json'),
      ArtLoader.data<string[]>('quests/index.json'),
      ArtLoader.data<TutorialStepData[]>('tutorial.json'),
      ArtLoader.data<MaintenanceTaskData[]>('maintenance.json'),
      ArtLoader.data<QuestData[]>('pool_quests_a.json'),
      ArtLoader.data<QuestData[]>('pool_quests_b.json'),
      ArtLoader.data<QuestData[]>('concierge_quests.json'),
      ArtLoader.data<BuildingEventData[]>('events.json'),
      ArtLoader.data<LodgeUpgradeData[]>('lodge_upgrades.json'),
      ArtLoader.data<ScenarioData[]>('scenarios.json')
    ]);
  const questList = (await Promise.all(questIndex.map((f) => ArtLoader.data<QuestData[]>('quests/' + f)))).flat();
  gm.allResidents = residents;
  // Au départ (niveau 1) seuls les résidents du RDC sont installés ; les autres arrivent avec les étages débloqués
  // Chantier 07 — casting aléatoire au démarrage : voisins et géographie uniques à chaque partie.
  const cols = buildingData.columns || 2;
  const unlockedIndices = Array.from({ length: cols * buildingData.floors }, (_, i) => i)
    .filter((i) => GameRules.isFloorUnlocked(1, Math.floor(i / cols)));
  const draft = ResidentDraft.draftInitialResidents(residents, poolList, unlockedIndices);
  gm.residents = draft.placed;
  gm.candidatePoolIds = draft.candidatePoolIds;
  gm.quests = questList;
  gm.poolQuests = GameRules.poolQuests(questList);
  gm.conciergeQuests = conciergeQuestList;
  gm.poolResidentQuests = [...poolQuestListA, ...poolQuestListB];
  gm.cases = caseList;
  gm.building = buildingData;
  gm.councilProposals = councilList;
  const skillTracks = skillList;

  const building = new Building();
  await building.build(buildingData, residents, councilList);
  world.scene.add(building.group);

  const ui = new UI();
  ui.build(app);
  loading.remove();

  const questSystem = new QuestSystem(building);
  const scheduler = new ScheduleSystem(questSystem);
  questSystem.scheduler = scheduler;
  const incidentSystem = new IncidentSystem(building, questSystem);
  const investigation = new InvestigationController(world.cam, questSystem);
  const councilSystem = new CouncilSystem();
  const occupancy = new OccupancySystem(building, questSystem);
  occupancy.setPool(poolList);
  const lifeSim = new LifeSimSystem(building, questSystem);
  lifeSim.onVoluntaryLeave = (id) => occupancy.voluntaryDepart(id);
  const contracts = new ContractSystem();
  contracts.setData(contractList);
  const economy = new EconomySystem(building, questSystem);
  const alliances = new AllianceSystem();
  const specialists = new SpecialistSystem(questSystem);
  const commonAreas = new CommonAreaSystem(questSystem);
  commonAreas.setTasks(maintenanceList);
  const buildingLevels = new BuildingLevelSystem();
  ScenarioRules.setData(scenarioList);
  const buildingEvents = new BuildingEventSystem(questSystem);
  buildingEvents.setData(eventList);
  scheduler.events = buildingEvents;
  commonAreas.cleanBonus = (n) => buildingLevels.addClean(n);
  specialists.cleanBonus = (n) => buildingLevels.addClean(n);
  councilSystem.blocBonus = () => alliances.blocBonus();
  buildingLevels.onLevelUp = (level) => {
    building.setLevel(level);
    occupancy.applyUnlockedFloors(level);
    ui.setTier(gm.getBuildingTier());
    refreshImmeubleIfOpen();
    // Chantier 09 — Victoire de Saison au Niveau 5 : Sans Fin ou bilan final.
    if (level >= 5 && !victoryShown) {
      victoryShown = true;
      ui.showVictory(gm);
    }
  };
  const time = new TimeSystem(() => {
    gm.nextDay();
    questSystem.onNewDay(); occupancy.onNewDay(); economy.onNewDay(); specialists.onNewDay();
    commonAreas.onNewDay(); contracts.onNewDay(); councilSystem.onNewDay(); buildingLevels.onNewDay();
    scheduler.onNewDay(); buildingEvents.onNewDay(); lifeSim.onNewDay(); lifeSim.resetClock();
    ui.setPlanning(planningView());
    refreshConciergeBadge();
  });
  councilSystem.onMeetingDue = () => openLodge('council');
  councilSystem.onExclude = (id) => occupancy.excludeResident(id);
  councilSystem.onAdopted = (p) => {
    ui.flashGold?.();
    const targetY = p.work?.element === 'toit' ? 4.2 : p.work?.element === 'escalier' ? 1.2 : 2.2;
    world.cam.zoomTo({ x: 0, y: targetY, z: 11.5 }, 1.8);
    window.setTimeout(() => world.cam.resetZoom(), 2400);
  };

  let settings = loadSettings();
  applySettings(settings);
  setSfxEnabled(settings.sfx);
  setWorldReducedMotion(settings.reducedMotion);

  let started = false;
  let victoryShown = false;
  let manualPause = false;
  let pendingApkMsg: string | null = null;
  const tutorial = new Tutorial(app, tutorialSteps);
  const hasModalOpen = (): boolean =>
    tutorial.isVisible() || ui.isSheetOpen() || ui.isLodgeOpen() || ui.isPlannerOpen() ||
    ui.isInvestigationOpen() || ui.isPauseMenuOpen() || ui.isSettingsOpen() || ui.isAdminOpen();
  const syncPause = (): void => {
    const want = !started || manualPause || hasModalOpen();
    if (gm.paused !== want) { gm.setPaused(want); ui.refreshPause(gm); }
    gm.readingModal = started && hasModalOpen();
    resetSpeedOnModal();
  };
  /** Une urgence (>= 2) non planifiée bloque le saut nocturne. */
  const urgentUnplanned = (): PendingQuest[] =>
    questSystem.queue.filter((p) => (p.data.urgence ?? 1) >= 2 && !gm.schedule.some((e) => e.questId === p.data.id));
  const skipNightBlocked = (): boolean => urgentUnplanned().length > 0;
  /** Remet la vitesse à ×1 dès qu'une modale s'ouvre ou qu'un événement critique survient. */
  const resetSpeedOnModal = (): void => {
    if (hasModalOpen() && gm.speed > 1) { gm.setSpeed(1); ui.refreshSpeed(gm); }
  };
  const flushApkToast = (): void => {
    if (!pendingApkMsg || !started || tutorial.isVisible() || hasModalOpen()) return;
    ui.toast(pendingApkMsg);
    pendingApkMsg = null;
  };
  const balance = new BalanceSession(gm, questSystem, () => ({ progress: time.progress, phase: time.cycleWeights.phase }));
  balance.subscribe((st) => ui.refreshBalanceLog(st.recording, st.count));
  tutorial.onVisibilityChange = (vis) => { syncPause(); if (!vis) flushApkToast(); };

  ui.init({
    onChoice: (p, c) => {
      if (questSystem.choose(p, c)) startPlanning(p); // qu\u00eate \u00e0 heures > 0 : planification forc\u00e9e dans l'\u00e9cran d\u00e9di\u00e9
    },
    onInvestigate: (p) => questSystem.startInvestigation(p),
    onCancelInvestigation: () => investigation.cancel(),
    onDismissSheet: () => { questSystem.dismissSheet(); syncPause(); },
    onSuspect: (i) => { investigation.resolve(i); balance.record('investigation_resolved', { suspectIndex: i }); },
    onClue: (i, text) => { sfx.clue(); ui.showClue(text); ui.markClueRead(i); },
    onSpeed: () => {
      gm.setSpeed(gm.speed > 1 ? 1 : 2);
      ui.refreshSpeed(gm);
      sfx.tap();
      balance.record('speed_changed', { speed: gm.speed });
    },
    onMagnifier: () => {
      const p = questSystem.queue.find((x) => x.data.mystery);
      if (p) { questSystem.open(p); tutorial.onMysteryQueued(); } else { ui.toast('Aucun mystère en attente.'); }
    },
    onRestart: () => { SaveSystem.clear(); location.reload(); },
    onEndless: () => { ui.hideVictory(); syncPause(); },
    onEndSeason: () => { ui.hideVictory(); SaveSystem.clear(); location.reload(); },
    onQuitToTitle: () => location.reload(),
    onResume: () => { manualPause = false; ui.hidePauseMenu(); syncPause(); },
    onPauseMenuOpen: () => { manualPause = true; syncPause(); },
    onSettingsChanged: (s: Settings) => {
      settings = s;
      saveSettings(s);
      applySettings(s);
      setSfxEnabled(s.sfx);
      setWorldReducedMotion(s.reducedMotion);
    },
    onConcierge: (tab) => openLodge(tab),
    onPostpone: (p) => questSystem.postpone(p),
    onContractChoose: (id) => { contracts.choose(id); balance.record('contract_chosen', { id }); openLodge('agenda'); },
    onCallSpecialist: (kind, tier, questId) => {
      if (specialists.call(kind, tier, questId)) {
        balance.record('specialist_called', { kind, tier, cost: GameRules.specialistTierCost(tier), questId: questId ?? null });
        ui.showPhone(lodgeItems());
        ui.setPlanning(planningView());
      }
    },
    onTakeLoan: () => {
      if (economy.takeLoan()) {
        balance.record('loan_taken', { amount: CONFIG.loanAmount, perDay: CONFIG.loanDailyRepay });
        ui.showPhone(lodgeItems());
      }
    },
    onRevealClue: () => {
      if (gm.skillLevel('enquete') >= 3 && gm.useFreeSkillToday()) {
        const missing = gm.cases.find((c) => c.clue && !gm.clues.some((x) => x.startsWith(c.clue!)));
        gm.addClue(missing?.clue ?? 'Un nouveau témoignage émerge dans le hall.');
        ui.toast('Indice révélé ! (' + gm.clues.length + ' au total)');
        ui.setClues(gm.clues, true, mysteryOpts());
        if (ui.openTab === 'clues') ui.showLodge('clues');
      } else {
        ui.toast('Nécessite Enquêteur niv. 3 (1 utilisation/jour).');
      }
    },
    onCouncilPropose: (id) => {
      const before = gm.council.owned.length;
      councilSystem.propose(id);
      const p = gm.councilProposals.find((x) => x.id === id);
      balance.record('council_proposed', { id, cost: p?.cost ?? 0, adopted: gm.council.owned.length > before });
    },
    onLodgeClose: () => {
      pickTarget = null;
      ui.clearSchedulePick();
      councilSystem.endMeeting();
      ui.hideLodge();
      closePlanner();
    },
    onLodgeOpen: (p) => { ui.hideLodge(); questSystem.open(p); },
    onPlan: (p) => startPlanning(p),
    onPlannerClose: () => closePlanner(),
    onSchedulePick: (day, slot) => {
      if (!pickTarget) return;
      if (questSystem.plan(pickTarget, day, slot)) {
        pickTarget = null;
        ui.clearSchedulePick();
        ui.clearPlannerPick();
        ui.hidePlanner();
        const pv = planningView();
        ui.setPlanning(pv);
        ui.setPlannerPlanning(pv, time.progress);
        ui.sortQueue(questSystem.queue, (id) => gm.schedule.some((e) => e.questId === id));
        ui.refreshLodgeItems(lodgeItems());
        refreshConciergeBadge();
      }
    },
    onSelfDone: (p) => questSystem.resolveSelfDone(p),
    onCalm: (p) => { if (questSystem.calm(p)) { ui.refreshLodgeItems(lodgeItems()); } },
    onBuyLodgeUpgrade: (id) => {
      const up = lodgeUpgradeList.find((u) => u.id === id);
      if (!up || !LodgeUpgrades.canBuy(up, gm.money, gm.buildingLevel, gm.lodgeUpgrades)) {
        ui.toast('Équipement indisponible (fonds ou niveau d\u2019immeuble insuffisant).');
        sfx.error();
        return;
      }
      gm.applyDeltas(-up.cost, 0);
      gm.lodgeUpgrades.push(up.id);
      gm.save();
      sfx.win();
      ui.toast('« ' + up.name + ' » installé dans la loge : ' + up.effect);
      balance.record('lodge_upgrade_bought', { id: up.id, cost: up.cost });
      ui.setImmeuble(immeubleView());
    },
    onInstallCandidate: (aptIndex, residentId) => {
      if (occupancy.installCandidate(aptIndex, residentId)) {
        ui.setImmeuble(immeubleView());
        refreshConciergeBadge();
      }
    },
    onProactiveAction: (id) => {
      if (scheduler.planProactive(id, gm.day)) {
        const pv = planningView();
        ui.setPlanning(pv);
        ui.setPlannerPlanning(pv, time.progress);
        ui.setAgendaData({ day: gm.day, phase: time.cycleWeights.phase, progress: time.progress, planning: pv, overdue: overdueView() }, lodgeItems());
      }
    },
    onRefuse: (p) => questSystem.refuse(p),
    onAdmin: () => openAdmin(true),
    onAdminClose: () => closeAdmin(),
    onToggleBalanceLog: () => void balance.toggle((m) => ui.toast(m)),
    onSkipNight: () => {
      if (time.skipNight(skipNightBlocked)) balance.record('skip_night', { day: gm.day });
    }
  });
  ui.onSheetOpened = () => {
    tutorial.onSheetOpened();
    ui.hideLodge();
    closePlanner();
  };

  const questOwner = (p: PendingQuest): string => p.apartment?.resident?.name ?? commonAreaLabel(p.commonAreaId ?? p.data.areaId);

  const lodgeItems = (): LodgeItem[] =>
    questSystem.queue.map((p) => ({
      quest: p,
      who: questOwner(p),
      aptLabel: p.apartment ? building.labelOf(p.apartment) : commonAreaLabel(p.commonAreaId ?? p.data.areaId),
      mystery: p.data.mystery,
      urgent: ((p.apartment?.criticality ?? p.criticality ?? 0) > 0.65) && !gm.schedule.some((e) => e.questId === p.data.id)
    }));

  /** Écran dédié « Planifier » (calendrier), sans ouvrir la loge concierge. */
  function openPlanner(): void {
    gm.setPaused(true);
    ui.refreshPause(gm);
    sfx.tap();
    ui.setPlannerItems(lodgeItems());
    ui.showPlanner(planningView(), overdueView(), time.progress, time.cycleWeights.phase, gm.day);
  }

  function closePlanner(): void {
    pickTarget = null;
    ui.clearPlannerPick();
    ui.hidePlanner();
    syncPause();
  }

  /** Planification forcée après validation d'un choix (sélecteur radio). */
  function startPlanning(p: PendingQuest): void {
    pickTarget = p;
    questSystem.dismissSheet();
    openPlanner();
    ui.beginPlannerPick(p);
  }

  function openLodge(tab: LodgeTab): void {
    gm.setPaused(true);
    ui.refreshPause(gm);
    sfx.tap();
    ui.setContract(contractView(gm, contracts, contractList));
    ui.setClues(gm.clues, gm.skillLevel('enquete') >= 3, mysteryOpts());
    ui.setAgendaData({ day: gm.day, phase: time.cycleWeights.phase, progress: time.progress, planning: planningView(), overdue: overdueView() }, lodgeItems());
    ui.setCouncil(councilSystem.view());
    ui.setImmeuble(immeubleView());
    ui.showLodge(tab);
  }

  const planningViews = () => makePlanningViews({ gm, scheduler, questSystem, questOwner, progress: () => time.progress });
  function planningView(): PlanningDayView[] { return planningViews().planningView(); }
  function overdueView(): ScheduleEntryView[] { return planningViews().overdueView(); }

  function immeubleView(): ImmeubleView {
    return immeubleViewOf({ gm, building, buildingData, skillTracks, poolList, nextLevel: () => buildingLevels.nextLevelInfo(), upgradeList: lodgeUpgradesView({ gm, upgradeList: lodgeUpgradeList }), netFlux: () => economy.dailyNetFlux() });
  }

  function mysteryOpts(): { pendingMysteries: number; cooldownDays: number } {
    return { pendingMysteries: questSystem.queue.filter((p) => p.data.mystery).length, cooldownDays: Math.max(0, CONFIG.mysteryCooldownDays - (gm.day - gm.lastMysteryDay)) };
  }

  function refreshConciergeBadge(): void {
    refreshHud(gm, questSystem, councilSystem, economy, ui);
  }

  // ----- Panneau admin (depuis le menu titre ou le menu pause) -----

  let adminFromPause = false;
  let pickTarget: PendingQuest | null = null;

  function adminData(): AdminData {
    return {
      buildingName: buildingData.name,
      columns: buildingData.columns,
      floors: buildingData.floors,
      quests: gm.quests,
      residents: gm.residents,
      poolResidents: poolList,
      poolResidentQuests: gm.poolResidentQuests,
      cases: gm.cases,
      councilProposals: gm.councilProposals,
      commonAreas: gm.building.commonAreas ?? [],
      contracts: contractList,
      skills: skillTracks,
      maintenance: maintenanceList,
      queue: questSystem.queue.map((p) => ({
        id: p.data.id,
        title: p.data.title,
        who: p.apartment?.resident?.name ?? '?',
        apartment: p.apartment ? building.labelOf(p.apartment) : '—',
        mystery: p.data.mystery,
        urgent: (p.apartment?.criticality ?? 0) > 0.65,
        criticality: p.apartment?.criticality ?? 0,
        postponed: !!p.postponed
      })),
      blocBonus: alliances.blocBonus(),
      phase: time.cycleWeights.phase,
      dayProgress: time.progress,
      schedule: gm.schedule.map((e) => ({ ...e })),
      life: gm.life
    };
  }

  function openAdmin(fromPause: boolean): void {
    adminFromPause = fromPause;
    if (fromPause) ui.hidePauseMenu();
    sfx.tap();
    const snap = started
      ? snapshotFromManager(gm, SaveSystem.getBest())
      : snapshotFromSave(SaveSystem.load(), SaveSystem.getBest());
    ui.showAdmin(AdminStats.build(snap, adminData()));
  }

  function closeAdmin(): void {
    ui.hideAdmin();
    if (adminFromPause) {
      adminFromPause = false;
      ui.showPauseMenu();
      ui.refreshPause(gm);
    }
  }

  function refreshImmeubleIfOpen(): void {
    if (ui.openTab === 'immeuble') ui.showImmeuble(immeubleView());
  }

  void initLiveUpdate().then((apk) => {
    if (!apk) return;
    pendingApkMsg = 'Nouvelle version disponible : build ' + apk.build + ' (Réglages → Télécharger l’APK)';
    flushApkToast();
  });

  const syncConflictPulse = (): void => {
    for (const apt of building.apartments) {
      apt.setConflictActive(!!apt.activeQuest?.involves);
    }
  };
  questSystem.onQueueChanged = () => {
    syncConflictPulse();
    // Événement critique : retour automatique en ×1 dès qu'une urgence >= 3 apparaît.
    if (questSystem.queue.some((p) => (p.data.urgence ?? 1) >= 3) && gm.speed > 1) { gm.setSpeed(1); ui.refreshSpeed(gm); }
    ui.setEmpty(questSystem.queue.length === 0);
    ui.sortQueue(questSystem.queue, (id) => gm.schedule.some((e) => e.questId === id));
    const mysteries = questSystem.queue.filter((p) => p.data.mystery).length;
    ui.refreshMysteries(mysteries);
    ui.refreshLodgeItems(lodgeItems());
    refreshConciergeBadge();
    refreshImmeubleIfOpen();
    if (mysteries > 0) tutorial.onMysteryQueued();
  };
  questSystem.onFirstQuest = () => tutorial.onFirstQuest();
  questSystem.onQuestResolved = (p, c) => {
    if (p.data.maintenance) {
      if (c === null) commonAreas.onMaintenanceMissed(p.data.maintenance);
      else commonAreas.onMaintenanceResolved(p.data.maintenance, c.label === p.data.choices[0]?.label);
    }
    alliances.onQuestResolved(p, c);
    lifeSim.onQuestResolved(p, c);
    contracts.onQuestResolved();
    if (p.data.id === 'cambriolage' && c) {
      gm.addClue('Cambriolage pendant des vacances : serrure forcée, rien de volé.');
    }
    ui.setContract(contractView(gm, contracts, contractList));
    refreshConciergeBadge();
    gm.save();
  };
  contracts.onChanged = () => {
    ui.setContract(contractView(gm, contracts, contractList));
    refreshConciergeBadge();
  };

  const syncEvolution = () => {
    const tier = gm.getBuildingTier();
    building.applyEvolution(tier, (id) => gm.getTrust(id));
    building.setLevel(gm.buildingLevel);
    building.applyWorks(GameRules.workLevels(gm.councilProposals, gm.council.owned));
    ui.setTier(tier);
  };

  gm.on('startInvestigation', (p) => investigation.begin(p as PendingQuest));
  gm.on('gauges', () => ui.refreshGauges(gm));
  gm.on('evolution', syncEvolution);
  gm.on('residents', refreshImmeubleIfOpen);
  gm.on('life', refreshImmeubleIfOpen);
  gm.on('moraleZero', (id) => occupancy.onMoraleZero(id as string));
  gm.on('likedZero', (id) => {
    const r = gm.residents.find((x) => x.id === (id as string));
    ui.toast((r?.name ?? 'Un voisin') + ' est détesté de tous (amitié à 0) : exclusion au prochain conseil !');
  });
  gm.on('council', () => {
    councilSystem.syncEscalation();
    buildingLevels.checkLevelUp();
    ui.refreshCouncil(councilSystem.view());
    refreshConciergeBadge();
  });
  gm.on('level', () => {
    ui.setTier(gm.getBuildingTier());
    refreshImmeubleIfOpen();
  });
  gm.on('clean', () => refreshImmeubleIfOpen());
  gm.on('schedule', () => {
    ui.setPlanning(planningView());
    ui.setPlannerPlanning(planningView(), time.progress);
    refreshConciergeBadge();
  });
  gm.on('clues', () => ui.setClues(gm.clues, gm.skillLevel('enquete') >= 3, mysteryOpts()));
  gm.on('skills', refreshImmeubleIfOpen);
  gm.on('occupancy', refreshImmeubleIfOpen);
  gm.on('maintenance', refreshImmeubleIfOpen);
  gm.on('common', () => {
    refreshImmeubleIfOpen();
    ui.refreshGauges(gm);
  });
  gm.on('gameover', () => {
    sfx.gameover();
    haptic([80, 60, 80, 60, 120]);
    ui.showGameOver(gm);
  });

  new InputRaycaster(world.cam.camera, world.renderer.domElement, building.hitboxes(), (obj) => {
    const apt = building.apartments.find((a) => a.hitbox === obj);
    if (apt && GameRules.isFloorUnlocked(gm.buildingLevel, apt.floor)) questSystem.openFromApartment(apt);
  });

  window.addEventListener('resize', () => world.resize());

  // Écran titre par-dessus ; le jeu démarre en pause derrière, révélant l'immeuble illuminé.
  gm.setPaused(true);
  ui.setHudVisible(false);
  syncEvolution();
  const title = new TitleScreen();
  title.build(app, {
    hasSave: SaveSystem.load() != null,
    best: SaveSystem.getBest(),
    buildingName: buildingData.name,
    scenarios: scenarioList.map((sc) => ({ id: sc.id, name: sc.name, difficulty: sc.difficulty, chips: sc.chips }))
  });
  title.init({
    onContinue: () => start(false),
    onNewGame: () => start(true, title.getSelectedScenario()),
    onSettings: () => ui.showSettings(false),
    onAdmin: () => openAdmin(false)
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (ui.isSettingsOpen()) ui.hideSettings();
      else if (ui.isAdminOpen()) closeAdmin();
      else if (ui.isPauseMenuOpen()) { manualPause = false; ui.hidePauseMenu(); syncPause(); }
      else if (ui.isInvestigationOpen()) investigation.cancel();
      else if (ui.isPlannerOpen()) closePlanner();
      else if (ui.isLodgeOpen()) { councilSystem.endMeeting(); ui.hideLodge(); closePlanner(); }
      else if (ui.isSheetOpen()) { questSystem.dismissSheet(); syncPause(); }
      return;
    }
    if (e.code !== 'Space' || !started || gm.gameOver) return;
    if (ui.isSheetOpen() || ui.isLodgeOpen() || ui.isPlannerOpen() || ui.isInvestigationOpen() || ui.isSettingsOpen() || ui.isAdminOpen()) return;
    e.preventDefault();
    if (gm.paused) { manualPause = false; ui.hidePauseMenu(); syncPause(); }
    else { manualPause = true; ui.showPauseMenu(); syncPause(); }
  });

  async function start(newGame: boolean, scenarioId: string = 'lilas_classic'): Promise<void> {
    if (started) return;
    started = true;
    if (newGame) {
      SaveSystem.clear();
      // Chantier 09 — scénario sélectionné : modificateurs de départ (CONFIG global jamais muté).
      gm.scenarioId = scenarioId;
      const cfg = ScenarioRules.applyOverrides({ startMoney: CONFIG.startMoney, startReputation: CONFIG.startReputation }, scenarioId);
      gm.money = cfg.startMoney;
      gm.reputation = cfg.startReputation;
      // Maison des Artistes : ratio de noctambules parmi les résidents installés.
      ScenarioRules.applyNightRatio(gm.residents, scenarioId);
      await occupancy.syncResidents();
    }
    title.hide();
    ui.setHudVisible(true);
    if (!newGame) gm.load();
    buildingLevels.init();
    await occupancy.syncResidents();
    scheduler.rehydrate();
    gm.setPaused(false);
    syncEvolution();
    ui.refreshGauges(gm);
    ui.setClock(time.progress, time.cycleWeights.phase, gm.day);
    ui.refreshPause(gm);
    ui.refreshSpeed(gm);
    ui.refreshMysteries(0);
    councilSystem.syncEscalation();
    occupancy.init();
    commonAreas.init();
    ui.setContract(contractView(gm, contracts, contractList));
    ui.setClues(gm.clues, gm.skillLevel('enquete') >= 3, mysteryOpts());
    refreshConciergeBadge();
    ui.hideLodge();
    ui.setEmpty(true);
    if (!Tutorial.isDone()) tutorial.start();
    syncPause();
    flushApkToast();
  }

  let lastFiredSlot = '';
  let lastParkedKind: string | null = null;
  let lastAreaAvg = -1;

  function animate(): void {
    requestAnimationFrame(animate);
    const dt = Math.min(world.clock.getDelta(), 0.1);
    const elapsed = world.clock.elapsedTime;
    const realHour = TimeSystem.hourAt(time.progress);
    questSystem.hourNow = realHour;
    if (started && hasModalOpen() && !gm.paused) { gm.setPaused(true); ui.refreshPause(gm); }
    if (started) { gm.readingModal = hasModalOpen(); resetSpeedOnModal(); }
    if (!gm.paused && !gm.gameOver) {
      const sdt = dt * gm.speed;
      time.update(sdt);
      questSystem.update(sdt, time.cycleWeights.phase);
      incidentSystem.update(sdt);
      occupancy.updatePhase(time.cycleWeights.phase);
      lifeSim.update(sdt, realHour);
    }
    world.cam.update(dt);
    building.animate(elapsed, dt);

    const w = time.cycleWeights;
    world.updateCycle(w, settings.reducedMotion, elapsed);
    building.setCycleLighting(w.day, w.dusk, w.night);

    ui.setClock(time.progress, w.phase, gm.day);
    const canSkipNight = (realHour >= 21 || realHour < 6.5) && !skipNightBlocked();
    ui.refreshSkipNight(canSkipNight, skipNightBlocked() ? 'Impossible : une doléance urgente attend d\u2019être planifiée.' : undefined);
    const up = gm.upcomingEvent;
    ui.refreshEventBadge(up ? '\u2691 J' + up.triggerDay : null);
    if (up && ui.planner) {
      const ev = eventList.find((e) => e.id === up.id);
      ui.planner.eventBanner = ev
        ? () => {
            const cur = GameManager.instance.upcomingEvent;
            const evNow = cur ? eventList.find((e) => e.id === cur.id) : null;
            return evNow
              ? { title: evNow.title, requirement: buildingEvents.requirementLabel(evNow), daysLeft: Math.max(0, (cur?.triggerDay ?? 0) - GameManager.instance.day), ready: buildingEvents.isReadyNow() }
              : null;
          }
        : null;
    }

    const slotNow = GameRules.currentSlotId(time.progress);
    ui.updateBubbles(questSystem.queue, world.cam.camera, world.renderer.domElement, (areaId) => building.getCommonAreaAnchorWorld(areaId), { slot: slotNow, hour: realHour });
    ui.refreshAgendaProgress(time.progress, w.phase, gm.day);
    scheduler.setNow(gm.day, realHour);
    // Chaque (jour, créneau) n'est exécuté qu'une fois, même si la transition a eu lieu en pause.
    if (slotNow && !gm.paused && !gm.gameOver && lastFiredSlot !== gm.day + ':' + slotNow) {
      lastFiredSlot = gm.day + ':' + slotNow;
      scheduler.onSlotReached(gm.day, slotNow);
    }
    // Chantier 06 — camionnette du spécialiste présent aujourd'hui + état visuel des parties communes.
    const parkedKind = gm.specialists.find((sp) => sp.arrivalDay === gm.day)?.kind ?? null;
    if (parkedKind !== lastParkedKind) { building.setSpecialistParked(parkedKind); lastParkedKind = parkedKind; }
    const areaVals = Object.values(gm.commonAreas);
    const areaAvg = areaVals.length ? areaVals.reduce((a, b) => a + b, 0) / areaVals.length : 100;
    if (Math.abs(areaAvg - lastAreaAvg) > 0.5) { building.setCommonCondition(areaAvg); lastAreaAvg = areaAvg; }

    world.render();
  }
  animate();
}

void init();
