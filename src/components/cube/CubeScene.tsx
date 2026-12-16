import React, { useCallback, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import { AlertTriangle } from 'lucide-react';
import { FACE_COLORS, FACE_NORMALS, FACES } from '../../utils/constants';
import { useCubeStore } from '../../store/cubeStore';
import { useSettingsStore } from '../../store/settingsStore';
import { CubeCamera, DEFAULT_CAMERA_POSITION } from './CubeCamera';
import { useFaceInteraction } from './FaceInteraction';
import { RubiksCube } from './RubiksCube';
import { LoadingScreen } from '../layout/LoadingScreen';

function isWebGLSupported(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

const CubeSceneContent: React.FC = () => {
  const [isDraggingFace, setIsDraggingFace] = useState(false);
  const showFaceLabels = useSettingsStore((s) => s.showFaceLabels);
  const { handleStickerPointerDown } = useFaceInteraction(setIsDraggingFace);

  return (
    <>
      <color attach="background" args={['#0B0C0F']} />

      {/* Balanced studio 3-point lighting */}
      <ambientLight intensity={0.7} />
      <directionalLight
        position={[6, 9, 7]}
        intensity={1.32}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-6, -4, -5]} intensity={0.44} color="#cbd5e1" />
      <directionalLight position={[0, 6, -7]} intensity={0.36} color="#e2e8f0" />

      <RubiksCube onStickerPointerDown={handleStickerPointerDown} />

      {showFaceLabels &&
        FACES.map((face) => {
          const n = FACE_NORMALS[face];
          return (
            <Html
              key={face}
              position={[n[0] * 1.92, n[1] * 1.92, n[2] * 1.92]}
              center
              distanceFactor={8}
              style={{ pointerEvents: 'none' }}
            >
              <span
                className="px-2 py-0.5 rounded text-xs font-mono font-bold bg-[#111318]/90 border border-[#272B33]"
                style={{ color: FACE_COLORS[face] }}
              >
                {face}
              </span>
            </Html>
          );
        })}

      <ContactShadows
        position={[0, -2.15, 0]}
        opacity={0.4}
        scale={9}
        blur={2.4}
        far={5}
      />

      <CubeCamera disabled={isDraggingFace} />
    </>
  );
};

export const CubeScene: React.FC = () => {
  const resetCamera = useCubeStore((s) => s.resetCamera);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);
  const [sceneReady, setSceneReady] = useState(false);
  const webglAvailable = useMemo(() => isWebGLSupported(), []);

  const handleDoubleClick = useCallback(() => {
    resetCamera();
  }, [resetCamera]);

  if (!webglAvailable) {
    return (
      <div
        className="w-full h-full min-h-[260px] rounded-2xl bg-[#111318] border border-[#272B33] flex flex-col items-center justify-center p-6 text-center gap-2.5"
        role="alert"
      >
        <AlertTriangle className="w-7 h-7 text-[#E7B45C]" />
        <h2 className="text-base font-semibold text-[#F4F5F7]">WebGL Required for 3D View</h2>
        <p className="text-sm text-[#A0A5AF] max-w-sm">
          Your browser does not currently support WebGL. You can still use the shuffle, move
          controls, hints, and solver in the side panels, or enable hardware acceleration.
        </p>
      </div>
    );
  }

  const maxDpr = reducedMotion ? 1.25 : 1.75;

  return (
    <div
      className="relative w-full h-full min-h-[240px] select-none touch-none rounded-2xl overflow-hidden bg-[#0B0C0F] border border-[#272B33]"
      onDoubleClick={handleDoubleClick}
      aria-label="Interactive 3D Rubik's Cube viewport"
    >
      {!sceneReady && (
        <div className="absolute inset-0 z-10">
          <LoadingScreen message="Initializing WebGL 3D Cube..." />
        </div>
      )}
      <Canvas
        shadows
        dpr={[1, maxDpr]}
        camera={{ position: DEFAULT_CAMERA_POSITION, fov: 38, near: 0.1, far: 100 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={() => setSceneReady(true)}
      >
        <CubeSceneContent />
      </Canvas>
    </div>
  );
};
