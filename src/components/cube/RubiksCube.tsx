import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getLayerRotationSpec, isCubieInLayer } from '../../engine/animation/AnimationController';
import { cubeStateToCubies } from '../../engine/cube/CubeSerializer';
import { type OuterFace } from '../../utils/constants';
import { useCubeStore } from '../../store/cubeStore';
import { useSettingsStore } from '../../store/settingsStore';
import { Cubie } from './Cubie';
import { MoveAnimation } from './MoveAnimation';
import { MovePreview } from './MovePreview';

interface RubiksCubeProps {
  onStickerPointerDown: (
    e: {
      stopPropagation: () => void;
      clientX: number;
      clientY: number;
      point: { x: number; y: number; z: number };
    },
    face: OuterFace,
    cubiePos: [number, number, number]
  ) => void;
}

export const RubiksCube: React.FC<RubiksCubeProps> = ({ onStickerPointerDown }) => {
  const cubeState = useCubeStore((s) => s.cubeState);
  const activeAnimation = useCubeStore((s) => s.activeAnimation);
  const hintMove = useCubeStore((s) => s.hintMove);
  const hintPreviewPlaying = useCubeStore((s) => s.hintPreviewPlaying);
  const solverStatus = useCubeStore((s) => s.solverStatus);
  const showHintPreviewAnimation = useSettingsStore((s) => s.showHintPreviewAnimation);
  const reducedMotion = useSettingsStore((s) => s.reducedMotion);

  const rootRef = useRef<THREE.Group>(null);

  const cubies = useMemo(() => cubeStateToCubies(cubeState), [cubeState]);

  const { staticCubies, rotatingCubies } = useMemo(() => {
    if (!activeAnimation) {
      return { staticCubies: cubies, rotatingCubies: [] };
    }
    const spec = getLayerRotationSpec(activeMoveFrom(activeAnimation));
    const stat: typeof cubies = [];
    const rot: typeof cubies = [];
    for (const c of cubies) {
      if (isCubieInLayer(c.position, spec.axis, spec.layerCoord)) {
        rot.push(c);
      } else {
        stat.push(c);
      }
    }
    return { staticCubies: stat, rotatingCubies: rot };
  }, [cubies, activeAnimation]);

  // Subtle celebratory hover when solver completes (disabled under reducedMotion)
  useFrame(({ clock }) => {
    if (!rootRef.current) return;
    if (solverStatus === 'completed' && !reducedMotion) {
      const t = clock.getElapsedTime();
      rootRef.current.position.y = Math.sin(t * 2.4) * 0.05;
    } else {
      rootRef.current.position.y = 0;
    }
  });

  const highlightedFace = hintMove && !activeAnimation ? hintMove.face : null;

  return (
    <group ref={rootRef}>
      {/* Central dark core sphere to seal internal gaps during layer rotation */}
      <mesh>
        <sphereGeometry args={[1.15, 24, 24]} />
        <meshStandardMaterial color="#0c0c10" roughness={0.85} metalness={0.1} />
      </mesh>

      {staticCubies.map((cubie) => (
        <Cubie
          key={cubie.id}
          cubie={cubie}
          highlightedFace={highlightedFace}
          onStickerPointerDown={onStickerPointerDown}
        />
      ))}

      {activeAnimation && rotatingCubies.length > 0 && (
        <MoveAnimation key={activeAnimation.id} activeMove={activeAnimation}>
          {rotatingCubies.map((cubie) => (
            <Cubie
              key={cubie.id}
              cubie={cubie}
              highlightedFace={highlightedFace}
              onStickerPointerDown={onStickerPointerDown}
            />
          ))}
        </MoveAnimation>
      )}

      {/* Visual-only intelligent hint directional overlay */}
      {hintMove && !activeAnimation && (
        <MovePreview
          move={hintMove.move}
          animate={!reducedMotion && (hintPreviewPlaying || showHintPreviewAnimation)}
        />
      )}
    </group>
  );
};

function activeMoveFrom(anim: { move: import('../../utils/constants').Move }) {
  return anim.move;
}
