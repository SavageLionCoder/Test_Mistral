export type ResidentTone = 'normal' | 'comique' | 'absurde';

export interface ResidentData {
  id: string;
  name: string;
  color: string;
  apartment: number;
  tone?: ResidentTone;
  lore?: string;
}

export interface QuestChoice {
  label: string;
  money: number;
  reputation: number;
  result: string;
}

export interface QuestData {
  id: string;
  title: string;
  description: string;
  residentId: string;
  mystery: boolean;
  caseId: string;
  marker?: string;
  involves?: string;
  chain?: string;
  part?: number;
  parts?: number;
  next?: string;
  choices: QuestChoice[];
}

export interface CaseData {
  id: string;
  questId: string;
  briefing: string;
  clues: string[];
  suspects: string[];
  correct: number;
  success: string;
  fail: string;
  money: number;
  reputation: number;
}

export interface BuildingData {
  id: string;
  name: string;
  columns: number;
  floors: number;
  residents: string[];
  quests: string[];
  cases: string[];
}

export type BuildingTier = 0 | 1 | 2 | 3;

export type CouncilProposalKind = 'improvement' | 'rule';

export interface CouncilProposalData {
  id: string;
  kind: CouncilProposalKind;
  title: string;
  description: string;
  cost: number;
  reputation: number;
  moneyPerDay: number;
  calm: boolean;
  trustAll: number;
  accepted: string;
  rejected: string;
}

export interface CouncilSave {
  lastMeetingDay: number;
  owned: string[];
  meetingsHeld: number;
}

export interface CouncilView {
  day: number;
  nextMeetingDay: number;
  meetingActive: boolean;
  money: number;
  proposals: CouncilProposalData[];
  rules: CouncilProposalData[];
  improvements: CouncilProposalData[];
}

export interface SaveData {
  money: number;
  reputation: number;
  day: number;
  questsResolved: number;
  trust?: Record<string, number>;
  council?: CouncilSave;
}

