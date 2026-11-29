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
  suspicion: number;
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
  suspicion: number;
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

export interface SaveData {
  money: number;
  reputation: number;
  suspicion: number;
  day: number;
  questsResolved: number;
  trust?: Record<string, number>;
}

