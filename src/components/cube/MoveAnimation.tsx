import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { animationController, getLayerRotationSpec } from '../../engine/animation/AnimationController';
import { computeAnimationDurationMs, easeInOutCubic } from '../../engine/animation/AnimationTiming';
import { type ActiveQueuedMove, useCubeStore } from '../../store/cubeStore';
import { useSettingsStore } from '../../store/settingsStore';

interface MoveAnimationProps {
  activeMove: ActiveQueuedMove;
  children: React.ReactNode;
}

export const MoveAnimation: React.FC<MoveAnimationProps> = ({ activeMove, children }) => {
  const groupRef = useRef<THREE.Group>(null);
  const elapsedRef = useRef(0);
  const completedRef = useRef(false);
  const unmountedRef = useRef(false);
  const durationRef = useRef(
    computeAnimationDurationMs(
      activeMove.move,
      activeMove.mode,
      useSettingsStore.getState().selectedSpeed
    )
  );

  const spec = getLayerRotationSpec(activeMove.move);

  useEffect(() => {
    unmountedRef.current = false;
    elapsedRef.current = 0;
    completedRef.current = false;
    durationRef.current = computeAnimationDurationMs(
      activeMove.move,
      activeMove.mode,
      useSettingsStore.getState().selectedSpeed
    );
    animationController.registerRenderer(activeMove.id);
    if (groupRef.current) {
      groupRef.current.rotation.set(0, 0, 0);
    }

    return () => {
      unmountedRef.current = true;
      animationController.unregisterRenderer(activeMove.id);
    };
  }, [activeMove.id, activeMove.move, activeMove.mode]);

  useFrame((_, delta) => {
    if (unmountedRef.current || completedRef.current || !groupRef.current) return;

    const store = useCubeStore.getState();

    // Abort immediately if store moved past this move ID or stopSolver cleared it
    if (!store.activeAnimation || store.activeAnimation.id !== activeMove.id) {
      return;
    }

    // Freeze mid-move while Auto Solve is paused without losing elapsed progress or rotation angle
    if (activeMove.mode === 'solver' && store.solverStatus === 'paused') {
      return;
    }

    const deltaMs = Math.min(delta * 1000, 100); // clamp frame spikes for smooth motion
    elapsedRef.current += deltaMs;

    const rawProgress = Math.min(1, elapsedRef.current / Math.max(1, durationRef.current));
    const eased = easeInOutCubic(rawProgress);
    const angle = spec.targetAngleRad * eased;

    groupRef.current.rotation.set(0, 0, 0);
    groupRef.current.rotation[spec.axis] = angle;

    if (rawProgress >= 1) {
      completedRef.current = true;
      // Snap to exact canonical target rotation (90 deg or 180 deg) before mathematical commit
      groupRef.current.rotation.set(0, 0, 0);
      groupRef.current.rotation[spec.axis] = spec.targetAngleRad;

      if (!animationController.hasCommitted(activeMove.id)) {
        store.commitAnimatedMove(activeMove);
      }
    }
  });

  return <group ref={groupRef}>{children}</group>;
};
