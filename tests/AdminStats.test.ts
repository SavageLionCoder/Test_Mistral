import { describe, it, expect } from 'vitest';
import { AdminStats } from '../src/core/AdminStats';
import type { AdminData, AdminSnapshot } from '../src/core/AdminStats';
import { GameManager } from '../src/core/GameManager';
import { GameRules } from '../src/core/GameRules';
import { CONFIG } from '../src/core/GameConfig';
import type {
  CaseData,
  CommonAreaData,
  ContractData,
  CouncilProposalData,
  LifeSave,
  MaintenanceTaskData,
  QuestData,
  ResidentData,
  SkillTrackData
} from '../src/core/types';
import { LifeRules } from '../src/core/LifeRules';
import { questsJson } from './helpers/quests';

const residents: ResidentData[] = [
  { id: 'r1', name: 'Mme Dubois', color: '#fff', apartment: 0, tone: 'normal', schedule: 'home', age: 68, wealth: 'mid' },
  { id: 'r2', name: 'Lucas', color: '#fff', apartment: 1, schedule: 'day' }
];

const quests: QuestData[] = [
  { id: 'q1', title: 'Fuite', description: 'd', residentId: 'r1', mystery: false, caseId: '', urgence: 3, choices: [] },
  {
    id: 'q2', title: 'Colis volé', description: 'd', residentId: 'r2', mystery: true, caseId: 'colis-vole-1',
    when: 'night', chain: 'arc1', part: 2, parts: 5, involves: 'r1', maintenance: 'fuite_cave',
    specialist: 'plombier', ap: 2, choices: []
  }
];

const proposals: CouncilProposalData[] = [
  { id: 'p1', kind: 'rule', title: 'Règle calme', description: 'd', cost: 10, reputation: 2, moneyPerDay: 0, calm: true, trustAll: 1, accepted: 'a', rejected: 'r' },
  { id: 'p2', kind: 'improvement', title: 'LED', description: 'd', cost: 15, reputation: 4, moneyPerDay: 1, calm: false, trustAll: 0, sponsor: 'r1', accepted: 'a', rejected: 'r' }
];

const cases: CaseData[] = [
  { id: 'c1', questId: 'q2', briefing: 'b', clues: ['a', 'b', 'c'], suspects: ['r1', 'r2', 'r3'], correct: 1, success: 's', fail: 'f', money: 10, reputation: 8 }
];

const commonAreas: CommonAreaData[] = [
  { id: 'hall', name: 'Hall', condition: 80 },
  { id: 'cave', name: 'Cave', condition: 20 }
];

const contracts: ContractData[] = [
  { id: 'ct1', title: 'Contrat 1', description: 'd', target: { type: 'quests', value: 3 }, rewardMoney: 10, rewardReputation: 2, failReputation: 1 }
];

const skills: SkillTrackData[] = [
  { id: 'bricolage', name: 'Bricolage', icon: '🔧', levels: [{ xp: 5, label: 'Bricoleur' }, { xp: 12, label: 'Expert' }, { xp: 20, label: 'Maître' }] }
];

const maintenance: MaintenanceTaskData[] = [
  { id: 'fuite_cave', icon: '🚿', name: 'Fuite cave', description: 'd', areaId: 'cave', ap: 1, money: 0, restore: 30, xp: 1 }
];

function makeData(over: Partial<AdminData> = {}): AdminData {
  return {
    buildingName: 'Les Lilas',
    columns: 2,
    quests,
    residents,
    cases,
    councilProposals: proposals,
    commonAreas,
    contracts,
    skills,
    maintenance,
    floors: 4,
    poolResidents: [{ id: 'nina', name: 'Nina', color: '#fff', apartment: -1, tone: 'comique' }],
    poolResidentQuests: [{ id: 'nina_v1', title: 'Post viral', description: 'd', residentId: 'nina', mystery: false, caseId: '', urgence: 1, ap: 1, choices: [] }],
    queue: [{ id: 'q2', title: 'Colis volé', who: 'Lucas', apartment: '0B', mystery: true, urgent: false, criticality: 0.3, postponed: false }],
    phase: 'day',
    dayProgress: 0.5,
    blocBonus: 1,
    schedule: [{ questId: 'q2', day: 8, slot: 'matin' as const, hours: 2, receivedDay: 7 }],
    ...over
  };
}

function makeSnap(over: Partial<AdminSnapshot> = {}): AdminSnapshot {
  return {
    money: 12,
    reputation: 50,
    day: 7,
    questsResolved: 9,
    investigationsResolved: 2,
    actionPoints: 2,
    commonAreas: { hall: 80, cave: 20 },
    trust: { r1: 2, r2: -1 },
    council: { lastMeetingDay: 0, owned: ['p1', 'p2'], meetingsHeld: 1 },
    clues: ['indice x'],
    skills: { bricolage: 6, mediation: 0, enquete: 0 },
    loan: { remaining: 9, perDay: 3 },
    apartments: { '1': { status: 'vacation', daysLeft: 2 } },
    contractOffered: ['ct1'],
    alliances: { 'r1|r2': 2 },
    specialists: [{ kind: 'plombier', arrivalDay: 8, tier: 'eco', questId: 'q1' }],
    questSpawnedOn: { q1: 7 },
    arcsStarted: ['arc1'],
    buildingLevel: 2,
    cleanliness: 30,
    best: 5,
    speed: 2,
    gameOver: false,
    morale: { r1: 80, r2: 10 },
    liked: { r1: 55, r2: 0 },
    arcToday: { arc1: 1 },
    maintenanceDoneToday: 1,
    freeSkillUsedDay: 7,
    schedule: [],
    contractActive: null,
    paused: true,
    ...over
  };
}

describe('AdminStats — snapshots', () => {
  it('snapshotFromSave(null) : valeurs par défaut de CONFIG', () => {
    const s = AdminStats.snapshotFromSave(null, 5);
    expect(s.money).toBe(CONFIG.startMoney);
    expect(s.reputation).toBe(CONFIG.startReputation);
    expect(s.day).toBe(1);
    expect(s.actionPoints).toBe(CONFIG.actionPointsPerDay);
    expect(s.council).toEqual({ lastMeetingDay: 0, owned: [], meetingsHeld: 0 });
    expect(s.best).toBe(5);
    expect(s.loan).toBeNull();
  });

  it('snapshotFromSave(save) : reprend les champs de la sauvegarde', () => {
    const s = AdminStats.snapshotFromSave(
      { money: 33, reputation: 44, day: 9, questsResolved: 7, trust: { r1: 1 }, council: { lastMeetingDay: 7, owned: ['p1'], meetingsHeld: 1 }, loan: { remaining: 3, perDay: 3 } },
      12
    );
    expect(s.money).toBe(33);
    expect(s.day).toBe(9);
    expect(s.questsResolved).toBe(7);
    expect(s.trust).toEqual({ r1: 1 });
    expect(s.council.owned).toEqual(['p1']);
    expect(s.loan).toEqual({ remaining: 3, perDay: 3 });
    expect(s.best).toBe(12);
  });

  it('snapshotFromManager(gm) : lit l’état live du gestionnaire', () => {
    const gm = new GameManager();
    gm.money = 21;
    gm.day = 3;
    gm.speed = 2;
    gm.questsResolved = 4;
    gm.council = { lastMeetingDay: 0, owned: ['p1'], meetingsHeld: 0 };
    const s = AdminStats.snapshotFromManager(gm, 8);
    expect(s.money).toBe(21);
    expect(s.day).toBe(3);
    expect(s.speed).toBe(2);
    expect(s.questsResolved).toBe(4);
    expect(s.council.owned).toEqual(['p1']);
    expect(s.best).toBe(8);
  });
});

describe('AdminStats — jauges', () => {
  it('gauges : toutes les jauges présentes avec valeurs, remplissage et criticité', () => {
    const g = AdminStats.gauges(makeSnap(), makeData());
    const byId = Object.fromEntries(g.map((x) => [x.id, x]));
    for (const id of ['money', 'reputation', 'upkeep', 'ap', 'day', 'tier', 'escalation', 'questsResolved', 'investigations', 'clues', 'loan', 'best']) {
      expect(byId[id], id).toBeDefined();
    }
    expect(byId.money.value).toBe('12');
    expect(byId.money.critical).toBe(true); // < 20
    expect(byId.money.fill).toBe(12);
    expect(byId.reputation.critical).toBe(false);
    // upkeep = moyenne des parties communes (80 + 20) / 2 = 50
    expect(byId.upkeep.value).toBe('50');
    expect(byId.upkeep.fill).toBe(50);
    expect(byId.ap.value).toBe('2/' + CONFIG.actionPointsPerDay);
    expect(byId.ap.critical).toBe(true);
    expect(byId.ap.fill).toBe(Math.round((2 / CONFIG.actionPointsPerDay) * 100));
    expect(byId.day.value).toBe('J7');
    expect(byId.tier.tier).toBe(GameRules.buildingTier(50, 7, 9));
    // 1 règle "calm" adoptée (p1) -> 1 - 0.2 = 0.8
    expect(byId.escalation.value).toContain('0.8');
    expect(byId.questsResolved.value).toBe('9');
    expect(byId.investigations.value).toBe('2');
    expect(byId.clues.value).toBe('1');
    expect(byId.loan.value).toContain('9');
    expect(byId.best.value).toContain('5');
  });
});

describe('AdminStats — quêtes', () => {
  it('questRows : métadonnées complètes + état (sortie aujourd’hui, arc lancé, en file)', () => {
    const rows = AdminStats.questRows(makeData(), makeSnap());
    expect(rows.length).toBe(2);
    const q1 = rows.find((r) => r.id === 'q1')!;
    expect(q1.resident).toBe('Mme Dubois');
    expect(q1.apartment).toBe(GameRules.apartmentLabel(0, 0));
    expect(q1.ap).toBe(3); // urgence 3, pas de champ ap
    expect(q1.spawnedToday).toBe(true);
    expect(q1.arcStarted).toBe(false);
    expect(q1.inQueue).toBe(false);
    const q2 = rows.find((r) => r.id === 'q2')!;
    expect(q2.mystery).toBe(true);
    expect(q2.caseId).toBe('colis-vole-1');
    expect(q2.when).toBe('nuit');
    expect(q2.ap).toBe(2);
    expect(q2.chain).toContain('arc1');
    expect(q2.chain).toContain('2/5');
    expect(q2.involves).toBe('r1');
    expect(q2.maintenance).toBe('fuite_cave');
    expect(q2.specialist).toBe('plombier');
    expect(q2.arcStarted).toBe(true);
    expect(q2.inQueue).toBe(true);
    expect(q2.spawnedToday).toBe(false);
  });

  it('questRows : catalogue réel complet (toutes les quêtes du jeu, résidents résolus)', () => {
    const data = makeData({ quests: questsJson, queue: [] });
    const rows = AdminStats.questRows(data, makeSnap({ day: 1, questSpawnedOn: {}, arcsStarted: [] }));
    expect(rows.length).toBe(questsJson.length);
    expect(rows.length).toBeGreaterThan(100);
    for (const r of rows) expect(r.resident.length).toBeGreaterThan(0);
  });
});

describe('AdminStats — conseil syndical', () => {
  it('councilSection : réunion due J8, prochaine J12, revenus, vote, propositions avec état adopté', () => {
    const c = AdminStats.councilSection(makeSnap({ day: 8 }), makeData());
    expect(c.day).toBe(8);
    expect(c.meetingDue).toBe(true);
    expect(c.nextMeetingDay).toBe(12);
    expect(c.lastMeetingDay).toBe(0);
    expect(c.meetingsHeld).toBe(1);
    expect(c.dailyIncome).toBe(1); // p2 -> +1/jour
    expect(c.escalationFactor).toBeCloseTo(0.8, 5); // p1 calm
    expect(c.avgTrust).toBeCloseTo(0.5, 5); // (2 + -1) / 2
    expect(c.blocBonus).toBe(1);
    // 0.3 + 50/250 + 0.5*0.12 + 1*0.06 = 0.62
    expect(c.voteChance).toBeCloseTo(0.62, 5);
    expect(c.proposals.length).toBe(2);
    expect(c.proposals.find((p) => p.id === 'p1')!.owned).toBe(true);
    expect(c.ownedRules).toEqual(['p1']);
    expect(c.ownedImprovements).toEqual(['p2']);
  });

  it('councilSection : pas de réunion due si déjà tenue ce jour-là', () => {
    const c = AdminStats.councilSection(makeSnap({ day: 8, council: { lastMeetingDay: 8, owned: [], meetingsHeld: 1 } }), makeData());
    expect(c.meetingDue).toBe(false);
    expect(c.nextMeetingDay).toBe(12);
    expect(c.dailyIncome).toBe(0);
  });

  it('councilSection : chance de vote clampée entre 5 % et 95 %', () => {
    const low = AdminStats.councilSection(makeSnap({ reputation: 0, trust: {} }), makeData({ blocBonus: 0 }));
    expect(low.voteChance).toBeGreaterThanOrEqual(0.05);
    const high = AdminStats.councilSection(makeSnap({ reputation: 100, trust: { r1: 3, r2: 3 } }), makeData({ blocBonus: 3 }));
    expect(high.voteChance).toBeLessThanOrEqual(0.95);
  });
});

describe('AdminStats — autres éléments', () => {
  it('miscSection : résidents (confiance + statut), zones, spécialistes, compétences, contrat, alliances, crédit, cas, entretiens', () => {
    const m = AdminStats.miscSection(makeSnap(), makeData());
    expect(m.residents.length).toBe(2);
    const r1 = m.residents.find((r) => r.id === 'r1')!;
    expect(r1.trust).toBe(2);
    expect(r1.trustLabel).toBe('Très satisfait');
    expect(r1.status).toBe('present');
    const r2 = m.residents.find((r) => r.id === 'r2')!;
    expect(r2.trustLabel).toBe('Contrarié');
    expect(r2.status).toBe('vacation');
    expect(m.areas.find((a) => a.id === 'hall')!.condition).toBe(80);
    expect(m.areas.find((a) => a.id === 'hall')!.needsInspection).toBe(false);
    expect(m.areas.find((a) => a.id === 'cave')!.needsInspection).toBe(true); // 20 < 30
    expect(m.specialists.length).toBe(1);
    expect(m.specialists[0].arrivalDay).toBe(8);
    expect(m.specialists[0].questId).toBe('q1');
    const brico = m.skills.find((s) => s.id === 'bricolage')!;
    expect(brico.level).toBe(1); // 6 XP >= seuil 5
    expect(brico.nextXp).toBe(12);
    expect(brico.nextLabel).toBe('Expert');
    expect(m.clues).toEqual(['indice x']);
    expect(m.contract.offered).toEqual(['ct1']);
    expect(m.contract.active).toBeNull();
    expect(m.alliances).toEqual([{ pair: 'r1 ↔ r2', value: 2 }]);
    expect(m.loan).toEqual({ remaining: 9, perDay: 3 });
    expect(m.cases.length).toBe(1);
    expect(m.cases[0].suspects).toBe(3);
    expect(m.cases[0].clueCount).toBe(3);
    expect(m.maintenance.length).toBe(1);
  });
});

describe('AdminStats — build', () => {
  it('build : assemble meta + gauges + quests + council + misc', () => {
    const vm = AdminStats.build(makeSnap(), makeData());
    expect(vm.meta.buildingName).toBe('Les Lilas');
    expect(vm.meta.day).toBe(7);
    expect(vm.meta.best).toBe(5);
    expect(vm.meta.speed).toBe(2);
    expect(vm.meta.queueCount).toBe(1);
    expect(vm.gauges.length).toBeGreaterThanOrEqual(10);
    expect(vm.quests.length).toBe(2);
    expect(vm.council.proposals.length).toBe(2);
    expect(vm.misc.residents.length).toBe(2);
  });
});

describe('AdminStats — éléments ajoutés (morale/amitié, pool, file détaillée, conseil J+4)', () => {
  it('snapshots : morale, amitié, arcToday, entretien du jour, compétence gratuite, contrat actif, pause', () => {
    const def = AdminStats.snapshotFromSave(null, 5);
    expect(def.morale).toEqual({});
    expect(def.liked).toEqual({});
    expect(def.arcToday).toEqual({});
    expect(def.maintenanceDoneToday).toBe(0);
    expect(def.freeSkillUsedDay).toBe(0);
    expect(def.contractActive).toBeNull();
    expect(def.paused).toBe(false);
    const s = AdminStats.snapshotFromSave(
      {
        day: 9, money: 10, reputation: 10, questsResolved: 1,
        morale: { r1: 10 }, liked: { r2: 0 }, arcToday: { arc1: 1 },
        maintenanceDay: 9, maintenanceDoneToday: 2, freeSkillUsedDay: 9,
        contract: { offered: [], active: { id: 'ct1', weekStart: 8, progress: 2 } }
      },
      3
    );
    expect(s.morale).toEqual({ r1: 10 });
    expect(s.liked).toEqual({ r2: 0 });
    expect(s.arcToday).toEqual({ arc1: 1 });
    expect(s.maintenanceDoneToday).toBe(2); // maintenanceDay === day
    expect(s.freeSkillUsedDay).toBe(9);
    expect(s.contractActive).toEqual({ id: 'ct1', weekStart: 8, progress: 2 });
    const otherDay = AdminStats.snapshotFromSave({ day: 9, money: 1, reputation: 1, questsResolved: 0, maintenanceDay: 8, maintenanceDoneToday: 2 }, 3);
    expect(otherDay.maintenanceDoneToday).toBe(0); // autre jour -> remis à 0
    const gm = new GameManager();
    gm.morale = { r1: 5 };
    gm.liked = { r2: 0 };
    gm.paused = true;
    gm.arcToday = { arc1: 1 };
    gm.maintenanceDoneToday = 2;
    gm.freeSkillUsedDay = 3;
    gm.contract.active = { id: 'ct1', weekStart: 1, progress: 3 };
    const live = AdminStats.snapshotFromManager(gm, 8);
    expect(live.morale).toEqual({ r1: 5 });
    expect(live.liked).toEqual({ r2: 0 });
    expect(live.paused).toBe(true);
    expect(live.arcToday).toEqual({ arc1: 1 });
    expect(live.maintenanceDoneToday).toBe(2);
    expect(live.freeSkillUsedDay).toBe(3);
    expect(live.contractActive).toEqual({ id: 'ct1', weekStart: 1, progress: 3 });
  });

  it('gauges : entretien du jour (X/max), moral moyen et amitié moyenne (critique si min < 20)', () => {
    const g = AdminStats.gauges(makeSnap(), makeData());
    const byId = Object.fromEntries(g.map((x) => [x.id, x]));
    expect(byId.maintenance.value).toBe('1/' + CONFIG.maintenanceMaxPerDay);
    expect(byId.maintenance.critical).toBe(false);
    expect(byId.maintenance.fill).toBe(Math.round((1 / CONFIG.maintenanceMaxPerDay) * 100));
    const full = Object.fromEntries(AdminStats.gauges(makeSnap({ maintenanceDoneToday: CONFIG.maintenanceMaxPerDay }), makeData()).map((x) => [x.id, x]));
    expect(full.maintenance.critical).toBe(true);
    // moral : (80 + 10) / 2 = 45, min 10 < 20 -> critique
    expect(byId.moraleAvg.value).toBe('45');
    expect(byId.moraleAvg.critical).toBe(true);
    // amitié : (55 + 0) / 2 = 27.5 -> 28, min 0 -> critique
    expect(byId.likedAvg.value).toBe('28');
    expect(byId.likedAvg.critical).toBe(true);
  });

  it('quêtes du pool : noms résolus via residents + poolResidents, appartement "pool" si apartment < 0', () => {
    const vm = AdminStats.build(makeSnap(), makeData());
    expect(vm.poolQuests.length).toBe(1);
    expect(vm.poolQuests[0].id).toBe('nina_v1');
    expect(vm.poolQuests[0].resident).toBe('Nina');
    expect(vm.poolQuests[0].apartment).toBe('pool');
    // la file détaillée est exposée telle quelle, et marque aussi les quêtes du catalogue
    expect(vm.queue.length).toBe(1);
    expect(vm.queue[0].id).toBe('q2');
    expect(vm.queue[0].criticality).toBe(0.3);
    const q2row = vm.quests.find((r) => r.id === 'q2')!;
    expect(q2row.inQueue).toBe(true);
    expect(vm.arcs.started).toEqual(['arc1']);
    expect(vm.arcs.today).toEqual({ arc1: 1 });
  });

  it('conseil : intervalle CONFIG, sponsor résolu en nom, exclusions des voisins détestés (amitié <= 0)', () => {
    const c = AdminStats.councilSection(makeSnap({ day: 8 }), makeData());
    expect(c.interval).toBe(CONFIG.councilInterval);
    expect(c.proposals.find((p) => p.id === 'p2')!.sponsorName).toBe('Mme Dubois');
    expect(c.proposals.find((p) => p.id === 'p1')!.sponsorName).toBeNull();
    expect(c.exclusions).toEqual([{ id: 'r2', name: 'Lucas', liked: 0 }]);
    const noExcl = AdminStats.councilSection(makeSnap({ liked: { r1: 50, r2: 50 } }), makeData());
    expect(noExcl.exclusions).toEqual([]);
  });

  it('misc : résidents avec moral/amitié/baseline/daysLeft + grille des appartements + pool + contrat actif + entretien', () => {
    const m = AdminStats.miscSection(makeSnap({ contractActive: { id: 'ct1', weekStart: 6, progress: 2 } }), makeData());
    const r2 = m.residents.find((r) => r.id === 'r2')!;
    expect(r2.morale).toBe(10);
    expect(r2.moraleLabel).toBe('Au fond du gouffre');
    expect(r2.liked).toBe(0);
    expect(r2.likedLabel).toBe('Détesté');
    expect(r2.daysLeft).toBe(2);
    expect(r2.baseline).toBe(GameRules.socialBaseline(residents[1], [residents[0]], { 'r1|r2': 2 }, 2));
    const r1 = m.residents.find((r) => r.id === 'r1')!;
    expect(r1.daysLeft).toBeNull();
    // grille : floors x columns = 8 appartements, ceux sans résident -> '—'
    expect(m.apartments.length).toBe(8);
    const apt0B = m.apartments.find((a) => a.label === '0B')!;
    expect(apt0B.resident).toBe('Lucas');
    expect(apt0B.status).toBe('vacation');
    expect(apt0B.daysLeft).toBe(2);
    const apt1A = m.apartments.find((a) => a.label === '1A')!;
    expect(apt1A.resident).toBe('—');
    expect(apt1A.status).toBe('present');
    // pool : nina non installé
    expect(m.poolResidents).toEqual([{ id: 'nina', name: 'Nina', installed: false, apartment: 'pool' }]);
    // contrat actif résolu avec progression/cible/récompenses
    expect(m.contract.active).toEqual({ id: 'ct1', title: 'Contrat 1', progress: 2, target: { type: 'quests', value: 3 }, rewardMoney: 10, rewardReputation: 2 });
    expect(m.maintenanceDone).toBe(1);
    expect(m.maintenanceMax).toBe(CONFIG.maintenanceMaxPerDay);
    expect(m.freeSkillUsedToday).toBe(true); // freeSkillUsedDay === day (7)
  });

  it('build : meta avec phase, progression du jour et pause', () => {
    const vm = AdminStats.build(makeSnap(), makeData());
    expect(vm.meta.phase).toBe('day');
    expect(vm.meta.dayProgress).toBe(0.5);
    expect(vm.meta.paused).toBe(true);
  });
});

describe('AdminStats — visualisateur de personnages', () => {
  it('characterRows : une fiche par personnage (résidents + pool, sans doublon), habite l’immeuble oui/non', () => {
    const rows = AdminStats.characterRows(makeSnap(), makeData());
    expect(rows.length).toBe(3); // r1, r2, nina (pool)
    const r1 = rows.find((c) => c.id === 'r1')!;
    expect(r1.livesInBuilding).toBe(true);
    expect(r1.apartment).toBe('0A');
    expect(r1.status).toBe('present');
    expect(r1.daysLeft).toBeNull();
    expect(r1.trust).toBe(2);
    expect(r1.trustLabel).toBe('Très satisfait');
    expect(r1.morale).toBe(80);
    expect(r1.liked).toBe(55);
    const r2 = rows.find((c) => c.id === 'r2')!;
    expect(r2.livesInBuilding).toBe(true);
    expect(r2.apartment).toBe('0B');
    expect(r2.status).toBe('vacation');
    expect(r2.daysLeft).toBe(2);
    expect(r2.liked).toBe(0);
    expect(r2.likedLabel).toBe('Détesté');
    const nina = rows.find((c) => c.id === 'nina')!;
    expect(nina.livesInBuilding).toBe(false);
    expect(nina.apartment).toBe('pool');
    expect(nina.status).toBeNull();
    expect(nina.daysLeft).toBeNull();
  });

  it('characterRows : infos relatives — quêtes (perso + implique), alliances, sponsor, suspect, affinités', () => {
    const rows = AdminStats.characterRows(makeSnap(), makeData());
    const r1 = rows.find((c) => c.id === 'r1')!;
    // q1 perso (sortie aujourd’hui J7) + q2 d’un autre voisin qui l’implique
    expect(r1.quests.length).toBe(2);
    const q1 = r1.quests.find((q) => q.id === 'q1')!;
    expect(q1.own).toBe(true);
    expect(q1.spawnedToday).toBe(true);
    const q2 = r1.quests.find((q) => q.id === 'q2')!;
    expect(q2.own).toBe(false);
    expect(q2.mystery).toBe(true);
    expect(q2.inQueue).toBe(true);
    expect(q2.arcStarted).toBe(true); // arc1 lancé
    expect(q2.when).toBe('nuit');
    expect(r1.alliances).toEqual([{ with: 'Lucas', value: 2 }]);
    expect(r1.sponsored).toEqual([{ id: 'p2', title: 'LED' }]);
    expect(r1.suspectIn).toEqual(['c1']);
    const r2 = rows.find((c) => c.id === 'r2')!;
    expect(r2.quests.length).toBe(1);
    expect(r2.quests[0].own).toBe(true);
    expect(r2.quests[0].title).toBe('Partie 2/5 · Colis volé');
    expect(r2.suspectIn).toEqual(['c1']);
    const nina = rows.find((c) => c.id === 'nina')!;
    expect(nina.quests.length).toBe(1);
    expect(nina.quests[0].id).toBe('nina_v1');
    expect(nina.quests[0].own).toBe(true);
    expect(nina.alliances).toEqual([]);
    expect(nina.sponsored).toEqual([]);
    // profil : âge/richesse/rythme/ton + affinités résolues en noms
    const data = makeData();
    const r1b = AdminStats.characterRows(makeSnap(), data)[0];
    expect(r1b.age).toBe(68);
    expect(r1b.wealth).toBe('mid');
    expect(r1b.schedule).toBe('home');
    expect(r1b.tone).toBe('normal');
  });

  it('build : expose characters dans le view model', () => {
    const vm = AdminStats.build(makeSnap(), makeData());
    expect(vm.characters.length).toBe(3);
    expect(vm.characters.filter((c) => c.livesInBuilding).length).toBe(2);
  });
});

describe('AdminStats \u2014 onglet Planning (emploi du temps)', () => {
  it('build : grille jours x cr\u00e9neaux, entr\u00e9e planifi\u00e9e, retard, jauge \u00ab emploi du temps \u00bb', () => {
    const snap = makeSnap({
      schedule: [
        { questId: 'q2', day: 8, slot: 'matin', hours: 2, receivedDay: 6 },
        { questId: 'q1', day: 6, slot: 'soir', hours: 2, receivedDay: 5 }
      ]
    });
    const vm = AdminStats.build(snap, makeData());
    expect(vm.planning.slots.map((s) => s.id)).toEqual(['matin', 'aprem', 'soir']);
    expect(vm.planning.days.length).toBe(CONFIG.planningDays + 1);
    const d8 = vm.planning.days.find((d) => d.day === 8)!;
    const matin = d8.slots.find((s) => s.id === 'matin')!;
    expect(matin.used).toBe(2);
    expect(matin.remaining).toBe(2);
    expect(matin.entries[0]).toMatchObject({ questId: 'q2', hours: 2, daysDelayed: 1, overdue: false });
    expect(vm.planning.overdue.length).toBe(1);
    expect(vm.planning.overdue[0]).toMatchObject({ questId: 'q1', daysDelayed: 2, overdue: true });
    const g = vm.gauges.find((x) => x.id === 'planning')!;
    expect(g).toBeDefined();
    expect(g.value).toBe('0/10h');
  });

  it('build : jauge emploi du temps compte les heures planifi\u00e9es aujourd\u2019hui', () => {
    const snap = makeSnap({ day: 7, schedule: [{ questId: 'q2', day: 7, slot: 'matin', hours: 3, receivedDay: 7 }] });
    const vm = AdminStats.build(snap, makeData());
    const g = vm.gauges.find((x) => x.id === 'planning')!;
    expect(g.value).toBe('3/10h');
    expect(g.fill).toBe(30);
  });
});

const LIFE: LifeSave = { residents: { r1: { rest: 80, career: 1, warnings: 1, infested: true, shadyVisits: 2 } }, building: { label: 'delabre', score: 40, security: 25, noise: { '1': 60 } } };

describe('AdminStats — lifesim & travaux visuels (PR #42/#43)', () => {
  it('gauges : label / sécurité / bruit de l’immeuble quand snap.life est présent', () => {
    const vm = AdminStats.build(makeSnap({ life: LIFE }), makeData());
    const ids = vm.gauges.map((g) => g.id);
    expect(ids).toContain('lifeLabel');
    expect(ids).toContain('lifeSecurity');
    expect(ids).toContain('lifeNoise');
    expect(vm.gauges.find((g) => g.id === 'lifeLabel')!.value).toBe('Délabré (40)');
    expect(vm.gauges.find((g) => g.id === 'lifeSecurity')!.critical).toBe(true);
    expect(vm.gauges.find((g) => g.id === 'lifeNoise')!.value).toBe('60');
  });

  it('gauges : pas de jauges lifesim sans snap.life', () => {
    const vm = AdminStats.build(makeSnap(), makeData());
    expect(vm.gauges.map((g) => g.id)).not.toContain('lifeLabel');
  });

  it('characterRows : expose l’état de vie (lifesim) du résident', () => {
    const rows = AdminStats.characterRows(makeSnap(), makeData({ life: LIFE }));
    const r1 = rows.find((c) => c.id === 'r1')!;
    expect(r1.life).toEqual({ rest: 80, career: LifeRules.careerLabel(1), warnings: 1, infested: true, shadyVisits: 2 });
    const nina = rows.find((c) => c.id === 'nina')!;
    expect(nina.life).toBeNull();
  });

  it('snapshotFromManager / snapshotFromSave : copient life', () => {
    const snap = AdminStats.snapshotFromSave({ day: 3, life: LIFE } as never, 9);
    expect(snap.life?.building.label).toBe('delabre');
    expect(snap.life?.residents.r1.infested).toBe(true);
    const snap2 = AdminStats.snapshotFromSave({ day: 3 } as never, 9);
    expect(snap2.life?.building.label).toBe('banal');
  });
});
