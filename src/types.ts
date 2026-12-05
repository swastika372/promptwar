export type UnderstandingLabel =
  | 'Demonstrated Understanding'
  | 'Developing'
  | 'Getting Started';

export interface BoardState {
  low: number;
  high: number;
  mid: number | null;
  checkedIndices: number[];
  discardedIndices: number[];
  foundIndex: number | null;
}

export interface ChatMessage {
  id: string;
  role: 'tutor' | 'learner';
  content: string;
  isFallback?: boolean;
  timestamp: string;
}

export interface SearchStep {
  stepNumber: number;
  low: number;
  high: number;
  mid: number;
  midValue: number;
  comparison: string;
  nextRangeNote: string;
  discardedIndices: number[];
}

export interface SessionState {
  id: string;
  turnCount: number;
  hintCount: number;
  clarifyingQuestionUsed: boolean;
  status: 'active' | 'solved' | 'revealed';
  understandingLabel: UnderstandingLabel | null;
  evidence: string | null;
  nextStep: string | null;
  usedFallback: boolean;
  boardState: BoardState;
  messages: ChatMessage[];
}

export interface SessionResponse {
  session: SessionState;
  token?: string;
  config: {
    array: number[];
    target: number;
    isCustomProblem?: boolean;
    maxTurns: number;
    maxHints: number;
    workedSteps?: SearchStep[];
    foundIndex?: number | null;
    checksCount?: number;
    checkedIndices?: number[];
  };
  aiConfigured: boolean;
  usedFallback?: boolean;
  fallbackReason?: string;
}
