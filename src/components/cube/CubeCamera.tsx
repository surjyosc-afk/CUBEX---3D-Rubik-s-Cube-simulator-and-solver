import React, { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useCubeStore } from '../../store/cubeStore';

export const DEFAULT_CAMERA_POSITION: [number, number, number] = [5.5, 4.3, 6.0];
const BASE_FOV = 38;

interface CubeCameraProps {
  disabled: boolean;
}

export const CubeCamera: React.FC<CubeCameraProps> = ({ disabled }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera, size } = useThree();
  const cameraResetCounter = useCubeStore((s) => s.cameraResetCounter);

  // Adapt vertical FOV on narrow portrait viewports so the cube never clips horizontally
  useEffect(() => {
    if ('fov' in camera) {
      const aspect = size.width / Math.max(1, size.height);
      const targetFov = aspect < 1 ? Math.min(56, BASE_FOV / Math.max(aspect, 0.68)) : BASE_FOV;
      if (Math.abs(camera.fov - targetFov) > 0.25) {
        camera.fov = targetFov;
        camera.updateProjectionMatrix();
      }
    }
  }, [camera, size.width, size.height]);

  useEffect(() => {
    if (cameraResetCounter === 0) return;
    camera.position.set(...DEFAULT_CAMERA_POSITION);
    if (controlsRef.current) {
      controlsRef.current.target.set(0, 0, 0);
      controlsRef.current.update();
    }
  }, [cameraResetCounter, camera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!disabled}
      enableDamping
      dampingFactor={0.08}
      rotateSpeed={0.78}
      zoomSpeed={0.85}
      panSpeed={0.6}
      minDistance={4.1}
      maxDistance={12.5}
      enablePan
    />
  );
};
