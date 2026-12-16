import { FACE_AXIS, FACE_NORMALS, type Face, type Move } from '../../utils/constants';
import { parseMove } from '../cube/CubeNotation';
import type { QueuedMove } from './AnimationQueue';
import { devAssert, logSolveEvent } from './SolveSessionDebug';

export interface LayerRotationSpec {
  face: Face;
  axis: 'x' | 'y' | 'z';
  layerCoord: -1 | 0 | 1;
  targetAngleRad: number;
}

function isSliceFace(face: Face): boolean {
  return face === 'M' || face === 'E' || face === 'S';
}

/**
 * Computes the exact 3D rotation axis, layer coordinate (-1, 0, or 1), and target angle (radians)
 * for any canonical cube move (including M, E, S middle slices) in Three.js right-handed coordinates.
 */
export function getLayerRotationSpec(move: Move): LayerRotationSpec {
  const { face, turn } = parseMove(move);
  const axis = FACE_AXIS[face];
  const normal = FACE_NORMALS[face];
  const dirSign = (axis === 'x' ? normal[0] : axis === 'y' ? normal[1] : normal[2]) as -1 | 1;
  const layerCoord: -1 | 0 | 1 = isSliceFace(face) ? 0 : dirSign;

  // Clockwise looking directly along -dirSign is -dirSign * pi/2 around +axis
  let targetAngleRad: number;
  if (turn === '') {
    targetAngleRad = -dirSign * (Math.PI / 2);
  } else if (turn === "'") {
    targetAngleRad = dirSign * (Math.PI / 2);
  } else {
    targetAngleRad = -dirSign * Math.PI;
  }

  return {
    face,
    axis,
    layerCoord,
    targetAngleRad,
  };
}

export function isCubieInLayer(
  position: readonly [number, number, number],
  axis: 'x' | 'y' | 'z',
  layerCoord: -1 | 0 | 1
): boolean {
  const idx = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  return position[idx] === layerCoord;
}

export interface ActiveAnimationLock {
  moveId: string;
  move: Move;
  sessionId?: string;
  solutionIndex?: number;
  spec: LayerRotationSpec;
}

const MAX_COMMITTED_LEDGER = 512;

/**
 * Single authoritative runtime animation lock & completion guard.
 * Guarantees at most one active face animation executes at a time,
 * no two renderer controllers operate concurrently, and no queued move commits twice.
 */
export class CubeAnimationController {
  private activeLock: ActiveAnimationLock | null = null;
  private mountedRenderers = new Set<string>();
  private committedMoveIds = new Set<string>();
  private committedOrder: string[] = [];

  public isLocked(): boolean {
    return this.activeLock !== null;
  }

  public getActiveLock(): ActiveAnimationLock | null {
    return this.activeLock;
  }

  public getMountedRendererCount(): number {
    return this.mountedRenderers.size;
  }

  public hasCommitted(moveId: string): boolean {
    return this.committedMoveIds.has(moveId);
  }

  public acquireLock(queuedMove: Pick<QueuedMove, 'id' | 'move' | 'sessionId' | 'solutionIndex'>): ActiveAnimationLock {
    devAssert(
      !this.committedMoveIds.has(queuedMove.id),
      `Attempted to acquire animation lock for already-committed move "${queuedMove.id}" (${queuedMove.move}).`,
      { moveId: queuedMove.id, move: queuedMove.move, sessionId: queuedMove.sessionId }
    );

    if (this.activeLock && this.activeLock.moveId !== queuedMove.id) {
      devAssert(
        false,
        `Concurrent face-turn lock requested for "${queuedMove.move}" (${queuedMove.id}) while "${this.activeLock.move}" (${this.activeLock.moveId}) holds lock.`,
        {
          moveId: queuedMove.id,
          move: queuedMove.move,
          sessionId: queuedMove.sessionId,
        }
      );
    }

    const spec = getLayerRotationSpec(queuedMove.move);
    this.activeLock = {
      moveId: queuedMove.id,
      move: queuedMove.move,
      sessionId: queuedMove.sessionId,
      solutionIndex: queuedMove.solutionIndex,
      spec,
    };

    logSolveEvent({
      type: 'lock_acquired',
      sessionId: queuedMove.sessionId,
      moveIndex: queuedMove.solutionIndex,
      move: queuedMove.move,
      moveId: queuedMove.id,
    });

    return this.activeLock;
  }

  public markCommittedOnce(moveId: string, move?: Move, sessionId?: string, moveIndex?: number): boolean {
    if (this.committedMoveIds.has(moveId)) {
      devAssert(
        false,
        `Duplicate move completion prevented for moveId "${moveId}" (${move ?? 'unknown'}).`,
        { moveId, move, sessionId, moveIndex }
      );
      return false;
    }

    this.committedMoveIds.add(moveId);
    this.committedOrder.push(moveId);
    if (this.committedOrder.length > MAX_COMMITTED_LEDGER) {
      const oldest = this.committedOrder.shift();
      if (oldest) this.committedMoveIds.delete(oldest);
    }

    if (this.activeLock?.moveId === moveId) {
      this.activeLock = null;
      logSolveEvent({
        type: 'lock_released',
        sessionId,
        moveIndex,
        move,
        moveId,
      });
    }

    return true;
  }

  public releaseLock(moveId?: string): void {
    if (!this.activeLock) return;
    if (moveId && this.activeLock.moveId !== moveId) return;
    const prev = this.activeLock;
    this.activeLock = null;
    logSolveEvent({
      type: 'lock_released',
      sessionId: prev.sessionId,
      moveIndex: prev.solutionIndex,
      move: prev.move,
      moveId: prev.moveId,
    });
  }

  public registerRenderer(moveId: string): void {
    this.mountedRenderers.add(moveId);
    devAssert(
      this.mountedRenderers.size <= 1,
      `Multiple active animation controllers mounted concurrently (${this.mountedRenderers.size}): ${Array.from(this.mountedRenderers).join(', ')}`,
      { moveId }
    );
  }

  public unregisterRenderer(moveId: string): void {
    this.mountedRenderers.delete(moveId);
  }

  public forceReset(): void {
    this.activeLock = null;
    this.mountedRenderers.clear();
  }
}

export const animationController = new CubeAnimationController();
