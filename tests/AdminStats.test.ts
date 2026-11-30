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
  MaintenanceTaskData,
  QuestData,
  ResidentData,
  SkillTrackData
} from '../src/core/types';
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
  { id: 'p2', kind: 'improvement', title: 'LED', description: 'd', cost: 15, reputation: 4, moneyPerDay: 1, calm: false, trustAll: 0, accepted: 'a', rejected: 'r' }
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
    queueIds: ['q2'],
    blocBonus: 1,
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
    contractActiveId: null,
    alliances: { 'r1|r2': 2 },
    specialists: [{ kind: 'plombier', arrivalDay: 8, tier: 'eco', questId: 'q1' }],
    questSpawnedOn: { q1: 7 },
    arcsStarted: ['arc1'],
    best: 5,
    speed: 2,
    gameOver: false,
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
    const data = makeData({ quests: questsJson, queueIds: [] });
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
    expect(m.contractOffered).toEqual(['ct1']);
    expect(m.contractActive).toBeNull();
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
