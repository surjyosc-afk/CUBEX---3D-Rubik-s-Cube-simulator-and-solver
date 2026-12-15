import React, { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useCubeStore } from '../../store/cubeStore';

export const DEFAULT_CAMERA_POSITION: [number, number, number] = [5.5, 4.3, 6.0];

interface CubeCameraProps {
  disabled: boolean;
}

export const CubeCamera: React.FC<CubeCameraProps> = ({ disabled }) => {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraResetCounter = useCubeStore((s) => s.cameraResetCounter);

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
