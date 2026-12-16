import type { Move } from '../../utils/constants';

export type SolveDebugEventType =
  | 'session_start'
  | 'solver_invoked'
  | 'solution_calculated'
  | 'solution_verified'
  | 'state_transition'
  | 'lock_acquired'
  | 'lock_released'
  | 'animation_start'
  | 'animation_complete'
  | 'move_committed'
  | 'session_complete'
  | 'session_error'
  | 'invariant_violation';

export interface SolveDebugEvent {
  timestamp: number;
  type: SolveDebugEventType;
  sessionId?: string;
  cubeVersion?: number;
  moveIndex?: number;
  move?: Move;
  moveId?: string;
  solverInvocationCount?: number;
  solutionLength?: number;
  solutionSequence?: readonly Move[];
  fromState?: string;
  toState?: string;
  detail?: string;
}

const MAX_DEBUG_EVENTS = 300;
const debugEvents: SolveDebugEvent[] = [];

const IS_DEV = Boolean(import.meta.env?.DEV);
const IS_TEST = Boolean(import.meta.env?.VITEST);

export function logSolveEvent(event: Omit<SolveDebugEvent, 'timestamp'>): void {
  if (!IS_DEV) return;
  const entry: SolveDebugEvent = {
    timestamp: Date.now(),
    ...event,
  };
  debugEvents.push(entry);
  if (debugEvents.length > MAX_DEBUG_EVENTS) {
    debugEvents.splice(0, debugEvents.length - MAX_DEBUG_EVENTS);
  }
  if (!IS_TEST && typeof console !== 'undefined') {
    console.debug('[CUBEX:SolveSession]', entry);
  }
}

export function getSolveDebugEvents(): readonly SolveDebugEvent[] {
  return debugEvents;
}

export function clearSolveDebugEvents(): void {
  debugEvents.length = 0;
}

/**
 * Development-only assertion for animation/solver invariants.
 * Records an invariant violation event and throws in dev/test mode.
 */
export function devAssert(condition: unknown, message: string, context?: Partial<SolveDebugEvent>): asserts condition {
  if (condition) return;
  logSolveEvent({
    type: 'invariant_violation',
    detail: message,
    ...context,
  });
  if (IS_DEV) {
    throw new Error(`[CUBEX Invariant Violation] ${message}`);
  }
}
