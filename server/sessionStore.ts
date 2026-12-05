import crypto from 'node:crypto';
import {
  BinarySearchTrace,
  computeBinarySearchTrace,
  PROBLEM_ARRAY,
  PROBLEM_TARGET,
  UnderstandingLabel,
} from './conceptNotes.js';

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

export interface SessionState {
  id: string;
  array: number[];
  target: number;
  trace: BinarySearchTrace;
  isCustomProblem: boolean;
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
  processedTurnIds: Set<string>;
}

const sessions = new Map<string, SessionState>();
const sessionLocks = new Map<string, Promise<void>>();

const EPHEMERAL_FALLBACK_SECRET = crypto.randomBytes(32).toString('hex');

function getStateSecret(): string {
  return process.env.STATE_SECRET?.trim() || EPHEMERAL_FALLBACK_SECRET;
}

/**
 * Create a tamper-evident HMAC-SHA256 token bound to session id and counters.
 */
export function signSessionState(session: SessionState): string {
  const payload = Buffer.from(
    JSON.stringify({
      id: session.id,
      t: session.turnCount,
      h: session.hintCount,
      c: session.clarifyingQuestionUsed ? 1 : 0,
      s: session.status,
    }),
    'utf8',
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', getStateSecret())
    .update(payload)
    .digest('base64url');

  return `${payload}.${sig}`;
}

/**
 * Constant-time verification of a client-submitted state token.
 */
export function verifySessionToken(token: string, expectedSessionId: string): boolean {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) return false;

  const payload = token.slice(0, dotIdx);
  const providedSig = token.slice(dotIdx + 1);

  const expectedSig = crypto
    .createHmac('sha256', getStateSecret())
    .update(payload)
    .digest('base64url');

  const bufA = Buffer.from(providedSig, 'utf8');
  const bufB = Buffer.from(expectedSig, 'utf8');
  if (bufA.length !== bufB.length) return false;
  if (!crypto.timingSafeEqual(bufA, bufB)) return false;

  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      id?: string;
    };
    return decoded.id === expectedSessionId;
  } catch {
    return false;
  }
}

/**
 * Serialize concurrent requests for the same session id to prevent double-increment races.
 */
export async function withSessionLock<T>(sessionId: string, fn: () => Promise<T>): Promise<T> {
  const prev = sessionLocks.get(sessionId) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  sessionLocks.set(sessionId, next);

  await prev;
  try {
    return await fn();
  } finally {
    release();
    if (sessionLocks.get(sessionId) === next) {
      sessionLocks.delete(sessionId);
    }
  }
}

export function createInitialBoardState(arrayLength: number): BoardState {
  return {
    low: 0,
    high: arrayLength - 1,
    mid: null,
    checkedIndices: [],
    discardedIndices: [],
    foundIndex: null,
  };
}

export function createCompletedBoardState(trace: BinarySearchTrace): BoardState {
  const lastStep = trace.steps[trace.steps.length - 1];
  return {
    low: lastStep ? lastStep.low : 0,
    high: lastStep ? lastStep.high : trace.array.length - 1,
    mid: lastStep ? lastStep.mid : null,
    checkedIndices: [...trace.checkedIndices],
    discardedIndices: [...trace.discardedIndices],
    foundIndex: trace.foundIndex,
  };
}

export function createWelcomeMessage(target: number): ChatMessage {
  return {
    id: crypto.randomUUID(),
    role: 'tutor',
    content:
      `Hi! I'm Binary Buddy. Let's trace how Binary Search looks for **${target}** in the sorted array above.\n\nWalk me through your reasoning: what are the starting \`low\` and \`high\` indexes, which middle indexes and values do you check at each step, how does the search range shrink, and what final result and check count do you end up with?`,
    timestamp: new Date().toISOString(),
  };
}

export function createSession(
  existingId?: string,
  customArray?: number[],
  customTarget?: number,
): SessionState {
  const id = existingId || crypto.randomUUID();
  const array = customArray ? [...customArray] : [...PROBLEM_ARRAY];
  const target = customTarget !== undefined ? customTarget : PROBLEM_TARGET;
  const trace = computeBinarySearchTrace(array, target);
  const isCustomProblem =
    customArray !== undefined || customTarget !== undefined;

  const session: SessionState = {
    id,
    array,
    target,
    trace,
    isCustomProblem,
    turnCount: 0,
    hintCount: 0,
    clarifyingQuestionUsed: false,
    status: 'active',
    understandingLabel: null,
    evidence: null,
    nextStep: null,
    usedFallback: false,
    boardState: createInitialBoardState(array.length),
    messages: [createWelcomeMessage(target)],
    processedTurnIds: new Set<string>(),
  };
  sessions.set(id, session);
  return session;
}

export function getSession(id: string): SessionState | undefined {
  return sessions.get(id);
}

export function resetSession(id: string): SessionState {
  const existing = sessions.get(id);
  if (existing && existing.isCustomProblem) {
    return createSession(id, existing.array, existing.target);
  }
  return createSession(id);
}
