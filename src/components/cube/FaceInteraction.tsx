import { useCallback, useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { FACE_NORMALS, type Face, type Move, type OuterFace } from '../../utils/constants';
import { isBusySolverStatus } from '../../engine/solver/SolutionPlan';
import { useCubeStore } from '../../store/cubeStore';

interface DragSession {
  startX: number;
  startY: number;
  pointerId?: number;
  minDragPx: number;
  hitFace: OuterFace;
  cubiePos: [number, number, number];
  hitPoint: THREE.Vector3;
}

const DEFAULT_MIN_DRAG_PX = 18;
const TOUCH_MIN_DRAG_PX = 14;
const MIN_ALIGNMENT = 0.52;

const AXIS_TANGENTS: Record<OuterFace, readonly ('x' | 'y' | 'z')[]> = {
  U: ['x', 'z'],
  D: ['x', 'z'],
  F: ['x', 'y'],
  B: ['x', 'y'],
  R: ['y', 'z'],
  L: ['y', 'z'],
};

function axisUnitVector(axis: 'x' | 'y' | 'z'): THREE.Vector3 {
  if (axis === 'x') return new THREE.Vector3(1, 0, 0);
  if (axis === 'y') return new THREE.Vector3(0, 1, 0);
  return new THREE.Vector3(0, 0, 1);
}

function getLayerFace(axis: 'x' | 'y' | 'z', coord: number): Face {
  if (coord === 0) {
    if (axis === 'x') return 'M';
    if (axis === 'y') return 'E';
    return 'S';
  }
  if (axis === 'x') return coord > 0 ? 'R' : 'L';
  if (axis === 'y') return coord > 0 ? 'U' : 'D';
  return coord > 0 ? 'F' : 'B';
}

/**
 * Resolves a 2D screen drag on a specific 3D face + cubie into an unambiguous standard Move.
 * Uses camera-space projection of the face's tangent axes and cross-product torque (N x D).
 */
export function resolveDragToMove(
  session: Pick<DragSession, 'startX' | 'startY' | 'hitFace' | 'cubiePos' | 'hitPoint'> & {
    minDragPx?: number;
  },
  clientX: number,
  clientY: number,
  camera: THREE.Camera,
  viewportSize: { width: number; height: number }
): Move | null {
  const dx = clientX - session.startX;
  const dy = clientY - session.startY;
  const dist = Math.hypot(dx, dy);
  if (dist < (session.minDragPx ?? DEFAULT_MIN_DRAG_PX)) return null;

  const dragDir = new THREE.Vector2(dx / dist, dy / dist);
  const originNDC = session.hitPoint.clone().project(camera);

  const [tAxisA, tAxisB] = AXIS_TANGENTS[session.hitFace];
  const normalAxis = (['x', 'y', 'z'] as const).find(
    (a) => a !== tAxisA && a !== tAxisB
  )!;

  let bestMove: Move | null = null;
  let bestScore = 0;

  for (const dragAxis of [tAxisA, tAxisB]) {
    // Rotating along dragAxis rotates the layer perpendicular to (normalAxis, dragAxis)
    const layerAxis = (['x', 'y', 'z'] as const).find(
      (a) => a !== normalAxis && a !== dragAxis
    )!;
    const layerCoord =
      layerAxis === 'x'
        ? session.cubiePos[0]
        : layerAxis === 'y'
          ? session.cubiePos[1]
          : session.cubiePos[2];

    const targetFace = getLayerFace(layerAxis, layerCoord);

    const worldStep = axisUnitVector(dragAxis);
    const tipNDC = session.hitPoint.clone().add(worldStep).project(camera);

    const sx = ((tipNDC.x - originNDC.x) * viewportSize.width) / 2;
    const sy = -((tipNDC.y - originNDC.y) * viewportSize.height) / 2;
    const screenLen = Math.hypot(sx, sy);
    if (screenLen < 1e-4) continue;

    const screenDir = new THREE.Vector2(sx / screenLen, sy / screenLen);
    const dot = dragDir.dot(screenDir);
    const absDot = Math.abs(dot);

    if (absDot >= MIN_ALIGNMENT && absDot > bestScore) {
      bestScore = absDot;
      const sign = dot >= 0 ? 1 : -1;
      const worldDragDir = worldStep.clone().multiplyScalar(sign);
      const faceNormal = new THREE.Vector3(...FACE_NORMALS[session.hitFace]);
      const torque = new THREE.Vector3().crossVectors(faceNormal, worldDragDir);
      const layerNormal = new THREE.Vector3(...FACE_NORMALS[targetFace]);

      // Torque along -layerNormal corresponds to clockwise looking directly at targetFace
      const isClockwise = torque.dot(layerNormal) < 0;
      bestMove = isClockwise ? targetFace : `${targetFace}'`;
    }
  }

  return bestMove;
}

export function useFaceInteraction(onDraggingChange: (dragging: boolean) => void) {
  const { camera, size } = useThree();
  const sessionRef = useRef<DragSession | null>(null);

  const cancelSession = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current = null;
      onDraggingChange(false);
    }
  }, [onDraggingChange]);

  const handleStickerPointerDown = useCallback(
    (
      e: {
        stopPropagation: () => void;
        clientX: number;
        clientY: number;
        pointerId?: number;
        pointerType?: string;
        nativeEvent?: { pointerId?: number; pointerType?: string };
        point: { x: number; y: number; z: number };
      },
      hitFace: OuterFace,
      cubiePos: [number, number, number]
    ) => {
      const store = useCubeStore.getState();
      if (
        !store.isCubeValid ||
        store.isScrambling ||
        isBusySolverStatus(store.solverStatus) ||
        (store.solverStatus === 'paused' && store.activeAnimation !== null)
      ) {
        return;
      }

      e.stopPropagation();
      const pointerType = e.pointerType ?? e.nativeEvent?.pointerType;
      const pointerId = e.pointerId ?? e.nativeEvent?.pointerId;
      sessionRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        pointerId,
        minDragPx: pointerType === 'touch' ? TOUCH_MIN_DRAG_PX : DEFAULT_MIN_DRAG_PX,
        hitFace,
        cubiePos,
        hitPoint: new THREE.Vector3(e.point.x, e.point.y, e.point.z),
      };
      onDraggingChange(true);
    },
    [onDraggingChange]
  );

  useEffect(() => {
    const onPointerMove = (ev: PointerEvent) => {
      const session = sessionRef.current;
      if (!session) return;
      if (session.pointerId !== undefined && ev.pointerId !== session.pointerId) return;

      const move = resolveDragToMove(
        session,
        ev.clientX,
        ev.clientY,
        camera,
        size
      );
      if (move) {
        sessionRef.current = null;
        onDraggingChange(false);
        useCubeStore.getState().executeManualMove(move);
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      const session = sessionRef.current;
      if (!session) return;
      if (session.pointerId !== undefined && ev.pointerId !== session.pointerId) return;
      cancelSession();
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, [camera, size, onDraggingChange, cancelSession]);

  return { handleStickerPointerDown, cancelSession };
}
