import type { CubeState } from '../engine/cube/CubeState';
import {
  initKociembaSolver,
  isKociembaInitialized,
  solveCubeStateSync,
  type SolutionAnalysis,
  type SolveOptions,
} from '../engine/solver/SolverAdapter';

export type WorkerRequestMessage =
  | { type: 'INIT'; requestId: number }
  | {
      type: 'SOLVE';
      requestId: number;
      cubeVersion: number;
      state: CubeState;
      options?: Pick<SolveOptions, 'mode' | 'optimalBudgetMs' | 'upperBound'>;
    };

export type WorkerPhase =
  | 'initializing_tables'
  | 'preparing'
  | 'validating'
  | 'calculating'
  | 'optimizing'
  | 'verifying';

export type WorkerResponseMessage =
  | { type: 'INIT_DONE'; requestId: number }
  | { type: 'PROGRESS'; requestId: number; cubeVersion: number; phase: WorkerPhase }
  | {
      type: 'SOLVE_DONE';
      requestId: number;
      cubeVersion: number;
      moves: string[];
      durationMs: number;
      analysis: SolutionAnalysis;
    }
  | {
      type: 'ERROR';
      requestId: number;
      cubeVersion?: number;
      error: string;
    };

self.onmessage = (event: MessageEvent<WorkerRequestMessage>) => {
  const msg = event.data;

  try {
    if (msg.type === 'INIT') {
      initKociembaSolver();
      const response: WorkerResponseMessage = { type: 'INIT_DONE', requestId: msg.requestId };
      self.postMessage(response);
      return;
    }

    if (msg.type === 'SOLVE') {
      self.postMessage({
        type: 'PROGRESS',
        requestId: msg.requestId,
        cubeVersion: msg.cubeVersion,
        phase: 'preparing',
      } satisfies WorkerResponseMessage);

      if (!isKociembaInitialized()) {
        self.postMessage({
          type: 'PROGRESS',
          requestId: msg.requestId,
          cubeVersion: msg.cubeVersion,
          phase: 'initializing_tables',
        } satisfies WorkerResponseMessage);
        initKociembaSolver();
      }

      self.postMessage({
        type: 'PROGRESS',
        requestId: msg.requestId,
        cubeVersion: msg.cubeVersion,
        phase: 'calculating',
      } satisfies WorkerResponseMessage);

      const result = solveCubeStateSync(msg.state, msg.options);

      self.postMessage({
        type: 'PROGRESS',
        requestId: msg.requestId,
        cubeVersion: msg.cubeVersion,
        phase: 'verifying',
      } satisfies WorkerResponseMessage);

      self.postMessage({
        type: 'SOLVE_DONE',
        requestId: msg.requestId,
        cubeVersion: msg.cubeVersion,
        moves: result.moves,
        durationMs: result.durationMs,
        analysis: result.analysis,
      } satisfies WorkerResponseMessage);
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown solver error';
    self.postMessage({
      type: 'ERROR',
      requestId: msg.requestId,
      cubeVersion: msg.type === 'SOLVE' ? msg.cubeVersion : undefined,
      error: message,
    } satisfies WorkerResponseMessage);
  }
};
