import type { Settings } from '../core/GameConfig';
import type { ApartmentStatus, ContractData, QuestChoice, SpecialistKind, XpTrack } from '../core/types';
import type { PendingQuest } from '../systems/QuestSystem';
import type { DayPhase } from '../core/TimeSystem';

export interface UICallbacks {
  onChoice: (p: PendingQuest, c: QuestChoice) => void;
  onInvestigate: (p: PendingQuest) => void;
  onCancelInvestigation: () => void;
  onDismissSheet: () => void;
  onSuspect: (idx: number) => void;
  onClue: (idx: number, text: string) => void;
  onSpeed: () => void;
  onMagnifier: () => void;
  onRestart: () => void;
  onQuitToTitle: () => void;
  onResume: () => void;
  onPauseMenuOpen: () => void;
  onSettingsChanged: (s: Settings) => void;
  onConcierge: (tab: LodgeTab) => void;
  onPostpone: (p: PendingQuest) => void;
  onContractChoose: (id: string) => void;
  onRound: (areaId: string) => void;
  onMaintenance: (taskId: string) => void;
  onCallSpecialist: (kind: SpecialistKind) => void;
  onTakeLoan: () => void;
  onRevealClue: () => void;
  onCouncilPropose: (id: string) => void;
  onLodgeClose: () => void;
  onLodgeOpen: (p: PendingQuest) => void;
}

export interface LodgeItem {
  quest: PendingQuest;
  who: string;
  aptLabel: string;
  mystery: boolean;
  urgent: boolean;
}

export type LodgeTab = 'agenda' | 'phone' | 'council' | 'immeuble' | 'clues';

export interface ContractView {
  offered: ContractData[];
  active: { def: ContractData; progress: number } | null;
}

export interface AptView {
  label: string;
  name: string;
  status: ApartmentStatus;
  trust: number;
  hasQuest: boolean;
}

export interface AreaView {
  id: string;
  name: string;
  condition: number;
}

export interface MaintenanceView {
  id: string;
  icon: string;
  name: string;
  areaName: string;
  ap: number;
  money: number;
  restore: number;
  canDo: boolean;
  reason?: string;
}

export interface SkillView {
  id: XpTrack;
  name: string;
  icon: string;
  level: number;
  xp: number;
  nextXp: number | null;
  nextLabel: string | null;
}

export interface ImmeubleView {
  apartments: AptView[];
  areas: AreaView[];
  skills: SkillView[];
  freeTime: boolean;
  tasks: MaintenanceView[];
}

export interface AgendaView {
  day: number;
  phase: DayPhase;
  progress: number;
}
