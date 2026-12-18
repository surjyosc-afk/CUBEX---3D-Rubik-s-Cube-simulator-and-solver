import type { Move } from '../../utils/constants';
import type { CubeState } from '../cube/CubeState';
import { validateCubeState } from '../cube/CubeValidator';
import { verifySolution } from './SolutionManager';
import type { SolutionAnalysis, SolveOptions } from './SolverAdapter';
import type { WorkerPhase, WorkerResponseMessage } from '../../workers/solver.worker';

export type SolverStageLabel =
  | 'Idle'
  | 'Preparing cube'
  | 'Validating cube'
  | 'Initializing solver tables'
  | 'Calculating solution'
  | 'Optimizing sequence'
  | 'Verifying solution'
  | 'Ready to solve'
  | 'Cancelled'
  | 'Error';

const PHASE_LABELS: Record<WorkerPhase, SolverStageLabel> = {
  preparing: 'Preparing cube',
  validating: 'Validating cube',
  initializing_tables: 'Initializing solver tables',
  calculating: 'Calculating solution',
  optimizing: 'Optimizing sequence',
  verifying: 'Verifying solution',
};

export type SolveInvocationPurpose = 'autosolve' | 'hint' | 'direct';

export interface SolveRequestOptions {
  state: CubeState;
  cubeVersion: number;
  purpose?: SolveInvocationPurpose;
  sessionId?: string;
  solverOptions?: Pick<SolveOptions, 'mode' | 'optimalBudgetMs' | 'upperBound'>;
  onStatus?: (label: SolverStageLabel) => void;
}

export interface SolverInvocationStats {
  total: number;
  autosolve: number;
  hint: number;
  direct: number;
  bySession: Record<string, number>;
}

export interface SolveResponse {
  moves: Move[];
  cubeVersion: number;
  durationMs: number;
  analysis: SolutionAnalysis;
}

interface PendingRequest {
  requestId: number;
  cubeVersion: number;
  cancelled: boolean;
  onStatus?: (label: SolverStageLabel) => void;
  resolve: (result: SolveResponse) => void;
  reject: (err: Error) => void;
}

export class SolverCancelledError extends Error {
  constructor(message = 'Solver request cancelled') {
    super(message);
    this.name = 'SolverCancelledError';
  }
}

/**
 * Singleton Web Worker RPC client managing asynchronous solve requests.
 * Handles lazy worker initialization, per-request cancellation via `requestId`,
 * independent main-thread solution verification before promise resolution,
 * and automatic dynamic-import fallback in non-Worker environments (e.g., jsdom).
 */
export class SolverWorkerClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private pending = new Map<number, PendingRequest>();
  private initPromise: Promise<void> | null = null;
  private initCallbacks = new Map<number, { resolve: () => void; reject: (e: Error) => void }>();
  private invocationStats: SolverInvocationStats = {
    total: 0,
    autosolve: 0,
    hint: 0,
    direct: 0,
    bySession: {},
  };

  public getInvocationStats(): SolverInvocationStats {
    return {
      ...this.invocationStats,
      bySession: { ...this.invocationStats.bySession },
    };
  }

  public resetInvocationStats(): void {
    this.invocationStats = {
      total: 0,
      autosolve: 0,
      hint: 0,
      direct: 0,
      bySession: {},
    };
  }

  private getWorker(): Worker | null {
    if (typeof Worker === 'undefined') return null;
    if (!this.worker) {
      this.worker = new Worker(new URL('../../workers/solver.worker.ts', import.meta.url), {
        type: 'module',
      });
      this.worker.onmessage = (event: MessageEvent<WorkerResponseMessage>) => {
        this.handleMessage(event.data);
      };
      this.worker.onerror = (event) => {
        const err = new Error(event.message || 'Solver Web Worker crashed');
        for (const [, cb] of this.initCallbacks) {
          cb.reject(err);
        }
        this.initCallbacks.clear();
        for (const [, req] of this.pending) {
          if (!req.cancelled) req.reject(err);
        }
        this.pending.clear();
        this.worker?.terminate();
        this.worker = null;
        this.initPromise = null;
      };
    }
    return this.worker;
  }

  private handleMessage(msg: WorkerResponseMessage): void {
    if (msg.type === 'INIT_DONE') {
      const cb = this.initCallbacks.get(msg.requestId);
      if (cb) {
        this.initCallbacks.delete(msg.requestId);
        cb.resolve();
      }
      return;
    }

    const req = this.pending.get(msg.requestId);
    if (!req) return;

    if (req.cancelled) {
      if (msg.type === 'SOLVE_DONE' || msg.type === 'ERROR') {
        this.pending.delete(msg.requestId);
      }
      return;
    }

    if (msg.type === 'PROGRESS') {
      req.onStatus?.(PHASE_LABELS[msg.phase]);
      return;
    }

    if (msg.type === 'SOLVE_DONE') {
      this.pending.delete(msg.requestId);
      req.resolve({
        moves: msg.moves as Move[],
        cubeVersion: msg.cubeVersion,
        durationMs: msg.durationMs,
        analysis: msg.analysis,
      });
      return;
    }

    if (msg.type === 'ERROR') {
      this.pending.delete(msg.requestId);
      const initCb = this.initCallbacks.get(msg.requestId);
      if (initCb) {
        this.initCallbacks.delete(msg.requestId);
        initCb.reject(new Error(msg.error));
      } else {
        req.reject(new Error(msg.error));
      }
    }
  }

  public warmup(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    const worker = this.getWorker();
    if (!worker) {
      return Promise.resolve();
    }

    this.initPromise = new Promise<void>((resolve, reject) => {
      const requestId = this.nextRequestId++;
      this.initCallbacks.set(requestId, { resolve, reject });
      worker.postMessage({ type: 'INIT', requestId });
    });

    return this.initPromise;
  }

  public solve(options: SolveRequestOptions): {
    requestId: number;
    promise: Promise<SolveResponse>;
    cancel: () => void;
  } {
    const requestId = this.nextRequestId++;
    const { state, cubeVersion, solverOptions, onStatus, purpose = 'direct', sessionId } = options;

    onStatus?.('Validating cube');
    const validation = validateCubeState(state);
    if (!validation.valid) {
      return {
        requestId,
        cancel: () => {},
        promise: Promise.reject(new Error(`Invalid cube state: ${validation.errors.join('; ')}`)),
      };
    }

    this.invocationStats.total += 1;
    this.invocationStats[purpose] += 1;
    if (sessionId) {
      this.invocationStats.bySession[sessionId] =
        (this.invocationStats.bySession[sessionId] ?? 0) + 1;
    }

    const worker = this.getWorker();

    if (!worker) {
      // Fallback for non-Worker test environments (dynamically imported so main bundle stays cubejs-free)
      let cancelled = false;
      const promise = (async (): Promise<SolveResponse> => {
        const { solveCubeStateSync } = await import('./SolverAdapter');
        if (cancelled) {
          throw new SolverCancelledError();
        }
        onStatus?.('Calculating solution');
        const res = solveCubeStateSync(state, {
          ...solverOptions,
          shouldCancel: () => cancelled,
        });
        onStatus?.('Verifying solution');
        if (!verifySolution(state, res.moves)) {
          throw new Error('Solution verification failed');
        }
        if (cancelled) {
          throw new SolverCancelledError();
        }
        onStatus?.('Ready to solve');
        return {
          moves: res.moves,
          cubeVersion,
          durationMs: res.durationMs,
          analysis: res.analysis,
        };
      })();

      return {
        requestId,
        cancel: () => {
          cancelled = true;
        },
        promise,
      };
    }

    let reqObj: PendingRequest;
    const promise = new Promise<SolveResponse>((resolve, reject) => {
      reqObj = {
        requestId,
        cubeVersion,
        cancelled: false,
        onStatus,
        resolve: (res) => {
          onStatus?.('Verifying solution');
          if (!verifySolution(state, res.moves)) {
            reject(new Error('Main-thread verification failed for worker solution.'));
            return;
          }
          onStatus?.('Ready to solve');
          resolve(res);
        },
        reject,
      };
      this.pending.set(requestId, reqObj);
      worker.postMessage({
        type: 'SOLVE',
        requestId,
        cubeVersion,
        state,
        options: solverOptions,
      });
    });

    return {
      requestId,
      cancel: () => {
        const entry = this.pending.get(requestId);
        if (entry && !entry.cancelled) {
          entry.cancelled = true;
          this.pending.delete(requestId);
          entry.onStatus?.('Cancelled');
          entry.reject(new SolverCancelledError());
        }
      },
      promise,
    };
  }

  public cancelAll(): void {
    for (const [id, req] of this.pending) {
      if (!req.cancelled) {
        req.cancelled = true;
        this.pending.delete(id);
        req.onStatus?.('Cancelled');
        req.reject(new SolverCancelledError());
      }
    }
  }
}

export const solverWorkerClient = new SolverWorkerClient();
