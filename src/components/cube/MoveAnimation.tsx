import React, { useEffect, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getLayerRotationSpec } from '../../engine/animation/AnimationController';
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
  const durationRef = useRef(
    computeAnimationDurationMs(
      activeMove.move,
      activeMove.mode,
      useSettingsStore.getState().selectedSpeed
    )
  );

  const spec = getLayerRotationSpec(activeMove.move);

  useEffect(() => {
    elapsedRef.current = 0;
    completedRef.current = false;
    durationRef.current = computeAnimationDurationMs(
      activeMove.move,
      activeMove.mode,
      useSettingsStore.getState().selectedSpeed
    );
    if (groupRef.current) {
      groupRef.current.rotation.set(0, 0, 0);
    }
  }, [activeMove.id, activeMove.move, activeMove.mode]);

  useFrame((_, delta) => {
    if (completedRef.current || !groupRef.current) return;

    const deltaMs = Math.min(delta * 1000, 100); // clamp frame spikes for smooth motion
    elapsedRef.current += deltaMs;

    const rawProgress = Math.min(1, elapsedRef.current / Math.max(1, durationRef.current));
    const eased = easeInOutCubic(rawProgress);
    const angle = spec.targetAngleRad * eased;

    groupRef.current.rotation.set(0, 0, 0);
    groupRef.current.rotation[spec.axis] = angle;

    if (rawProgress >= 1) {
      completedRef.current = true;
      groupRef.current.rotation[spec.axis] = spec.targetAngleRad;
      useCubeStore.getState().commitAnimatedMove(activeMove);
    }
  });

  return <group ref={groupRef}>{children}</group>;
};
