import { ArtLoader } from '../utils/ArtLoader';
import { GameRules } from './GameRules';
import { ResidentDraft } from './ResidentDraft';
import type { GameManager } from './GameManager';
import type { ScenarioData } from './ScenarioRules';
import type { LodgeUpgradeData } from './LodgeUpgrades';
import type { BuildingEventData, BuildingData, CaseData, ContractData, CouncilProposalData, MaintenanceTaskData, QuestData, ResidentData, SkillTrackData, TutorialStepData } from './types';

export interface LoadedData {
  residents: ResidentData[];
  poolList: ResidentData[];
  buildingData: BuildingData;
  councilList: CouncilProposalData[];
  skillTracks: SkillTrackData[];
  eventList: BuildingEventData[];
  lodgeUpgradeList: LodgeUpgradeData[];
  scenarioList: ScenarioData[];
  tutorialSteps: TutorialStepData[];
  maintenanceList: MaintenanceTaskData[];
  contractList: ContractData[];
}

/** Chantier 14 \u2014 chargement centralis\u00e9 des donn\u00e9es de partie (extrait de main.ts, limite 700 lignes). */
export async function loadGameData(gm: GameManager): Promise<LoadedData> {
  const [residents, caseList, buildingData, councilList, contractList, skillList, poolList, questIndex, tutorialSteps, maintenanceList, poolQuestListA, poolQuestListB, poolQuestListC, poolQuestListD, poolQuestListE, conciergeQuestList, conciergeQuestList2, genericQuestList, weatherQuestList, enqueteQuestList, eventList, lodgeUpgradeList, scenarioList] =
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
      ArtLoader.data<QuestData[]>('pool_quests_c.json'),
      ArtLoader.data<QuestData[]>('pool_quests_d.json'),
      ArtLoader.data<QuestData[]>('pool_quests_e.json'),
      ArtLoader.data<QuestData[]>('concierge_quests.json'),
      ArtLoader.data<QuestData[]>('concierge_quests_2.json'),
      ArtLoader.data<QuestData[]>('generic_quests.json'),
      ArtLoader.data<QuestData[]>('weather_quests.json'),
      ArtLoader.data<QuestData[]>('enquete_quests.json'),
      ArtLoader.data<BuildingEventData[]>('events.json'),
      ArtLoader.data<LodgeUpgradeData[]>('lodge_upgrades.json'),
      ArtLoader.data<ScenarioData[]>('scenarios.json')
    ]);
  const questList = (await Promise.all(questIndex.map((f) => ArtLoader.data<QuestData[]>('quests/' + f)))).flat();
  gm.allResidents = residents;
  // Chantier 07 \u2014 casting al\u00e9atoire au d\u00e9marrage : voisins et g\u00e9ographie uniques \u00e0 chaque partie.
  const cols = buildingData.columns || 2;
  const unlockedIndices = Array.from({ length: cols * buildingData.floors }, (_, i) => i)
    .filter((i) => GameRules.isFloorUnlocked(1, Math.floor(i / cols)));
  const draft = ResidentDraft.draftInitialResidents(residents, poolList, unlockedIndices);
  gm.residents = draft.placed;
  gm.candidatePoolIds = draft.candidatePoolIds;
  gm.quests = questList;
  gm.poolQuests = [...GameRules.poolQuests(questList), ...genericQuestList, ...weatherQuestList, ...enqueteQuestList];
  gm.conciergeQuests = [...conciergeQuestList, ...conciergeQuestList2];
  gm.poolResidentQuests = [...poolQuestListA, ...poolQuestListB, ...poolQuestListC, ...poolQuestListD, ...poolQuestListE];
  gm.cases = caseList;
  gm.building = buildingData;
  gm.councilProposals = councilList;
  return { residents, poolList, buildingData, councilList, skillTracks: skillList, eventList, lodgeUpgradeList, scenarioList, tutorialSteps, maintenanceList, contractList };
}
