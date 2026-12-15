import React, { useMemo } from 'react';
import { RoundedBox } from '@react-three/drei';
import { FACE_COLORS, type Face, type OuterFace } from '../../utils/constants';
import type { CubieDescriptor } from '../../engine/cube/CubeSerializer';

interface CubieProps {
  cubie: CubieDescriptor;
  onStickerPointerDown?: (
    e: { stopPropagation: () => void; clientX: number; clientY: number; point: { x: number; y: number; z: number } },
    face: OuterFace,
    cubiePos: [number, number, number]
  ) => void;
  highlightedFace?: Face | null;
}

const CUBIE_SIZE = 0.96;
const STICKER_SIZE = 0.82;
const STICKER_THICKNESS = 0.025;
const STICKER_OFFSET = CUBIE_SIZE / 2 + 0.002;

interface StickerSpec {
  key: 'px' | 'nx' | 'py' | 'ny' | 'pz' | 'nz';
  faceDir: OuterFace;
  position: [number, number, number];
  rotation: [number, number, number];
}

const STICKER_SPECS: readonly StickerSpec[] = [
  { key: 'px', faceDir: 'R', position: [STICKER_OFFSET, 0, 0], rotation: [0, Math.PI / 2, 0] },
  { key: 'nx', faceDir: 'L', position: [-STICKER_OFFSET, 0, 0], rotation: [0, -Math.PI / 2, 0] },
  { key: 'py', faceDir: 'U', position: [0, STICKER_OFFSET, 0], rotation: [-Math.PI / 2, 0, 0] },
  { key: 'ny', faceDir: 'D', position: [0, -STICKER_OFFSET, 0], rotation: [Math.PI / 2, 0, 0] },
  { key: 'pz', faceDir: 'F', position: [0, 0, STICKER_OFFSET], rotation: [0, 0, 0] },
  { key: 'nz', faceDir: 'B', position: [0, 0, -STICKER_OFFSET], rotation: [0, Math.PI, 0] },
];

// Rounded rectangle shape extruded slightly for crisp beveled stickers
function useStickerGeometry() {
  return useMemo(() => {
    const half = STICKER_SIZE / 2;
    const r = 0.085;
    // Use Plane/Box or ShapeGeometry? Three.js Shape + ExtrudeGeometry is super crisp!
    // Wait: let's import THREE lazily via standard module? Better direct import from 'three'.
    return { half, r };
  }, []);
}

import * as THREE from 'three';

let sharedStickerGeo: THREE.ExtrudeGeometry | null = null;
function getSharedStickerGeometry(): THREE.ExtrudeGeometry {
  if (sharedStickerGeo) return sharedStickerGeo;
  const s = STICKER_SIZE / 2;
  const r = 0.09;
  const shape = new THREE.Shape();
  shape.moveTo(-s + r, -s);
  shape.lineTo(s - r, -s);
  shape.quadraticCurveTo(s, -s, s, -s + r);
  shape.lineTo(s, s - r);
  shape.quadraticCurveTo(s, s, s - r, s);
  shape.lineTo(-s + r, s);
  shape.quadraticCurveTo(-s, s, -s, s - r);
  shape.lineTo(-s, -s + r);
  shape.quadraticCurveTo(-s, -s, -s + r, -s);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: STICKER_THICKNESS,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.center();
  sharedStickerGeo = geo;
  return geo;
}

export const Cubie: React.FC<CubieProps> = React.memo(
  ({ cubie, onStickerPointerDown, highlightedFace }) => {
    useStickerGeometry();
    const stickerGeometry = useMemo(() => getSharedStickerGeometry(), []);

    return (
      <group position={cubie.position}>
        {/* Dark graphite cubie body */}
        <RoundedBox
          args={[CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE]}
          radius={0.075}
          smoothness={4}
          castShadow
          receiveShadow
        >
          <meshStandardMaterial
            color="#15151a"
            roughness={0.58}
            metalness={0.1}
          />
        </RoundedBox>

        {/* Outward-facing colored stickers */}
        {STICKER_SPECS.map((spec) => {
          const stickerColorFace = cubie.stickers[spec.key];
          if (!stickerColorFace) return null;
          const color = FACE_COLORS[stickerColorFace];
          const isHighlighted = highlightedFace === spec.faceDir;

          return (
            <mesh
              key={spec.key}
              geometry={stickerGeometry}
              position={spec.position}
              rotation={spec.rotation}
              castShadow
              receiveShadow
              onPointerDown={(e) => {
                if (onStickerPointerDown) {
                  onStickerPointerDown(e, spec.faceDir, cubie.position);
                }
              }}
            >
              <meshStandardMaterial
                color={color}
                roughness={0.28}
                metalness={0.04}
                emissive={isHighlighted ? color : '#000000'}
                emissiveIntensity={isHighlighted ? 0.28 : 0}
              />
            </mesh>
          );
        })}
      </group>
    );
  }
);

Cubie.displayName = 'Cubie';
