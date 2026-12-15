import React, { useCallback, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Html } from '@react-three/drei';
import { FACE_COLORS, FACE_NORMALS, FACES } from '../../utils/constants';
import { useCubeStore } from '../../store/cubeStore';
import { useSettingsStore } from '../../store/settingsStore';
import { CubeCamera, DEFAULT_CAMERA_POSITION } from './CubeCamera';
import { useFaceInteraction } from './FaceInteraction';
import { RubiksCube } from './RubiksCube';
import { LoadingScreen } from '../layout/LoadingScreen';

const CubeSceneContent: React.FC = () => {
  const [isDraggingFace, setIsDraggingFace] = useState(false);
  const showFaceLabels = useSettingsStore((s) => s.showFaceLabels);
  const { handleStickerPointerDown } = useFaceInteraction(setIsDraggingFace);

  return (
    <>
      <color attach="background" args={['#0b0c10']} />

      {/* Studio 3-point lighting for realistic matte-gloss cubie separation */}
      <ambientLight intensity={0.68} />
      <directionalLight
        position={[6, 9, 7]}
        intensity={1.35}
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-bias={-0.0005}
      />
      <directionalLight position={[-6, -4, -5]} intensity={0.45} color="#cbd5e1" />
      <directionalLight position={[0, 6, -7]} intensity={0.38} color="#e2e8f0" />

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
                className="px-1.5 py-0.5 rounded text-[11px] font-mono font-bold bg-zinc-950/85 border border-white/15 shadow"
                style={{ color: FACE_COLORS[face] }}
              >
                {face}
              </span>
            </Html>
          );
        })}

      <ContactShadows
        position={[0, -2.15, 0]}
        opacity={0.45}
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
  const [sceneReady, setSceneReady] = useState(false);

  const handleDoubleClick = useCallback(() => {
    resetCamera();
  }, [resetCamera]);

  return (
    <div
      className="relative w-full h-full min-h-[260px] select-none touch-none rounded-2xl overflow-hidden bg-[#0b0c10] border border-white/[0.08]"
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
        dpr={[1, 2]}
        camera={{ position: DEFAULT_CAMERA_POSITION, fov: 38, near: 0.1, far: 100 }}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        onCreated={() => setSceneReady(true)}
      >
        <CubeSceneContent />
      </Canvas>
    </div>
  );
};
