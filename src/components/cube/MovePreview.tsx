import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FACE_COLORS, FACE_NORMALS, type Face, type Move } from '../../utils/constants';
import { parseMove } from '../../engine/cube/CubeNotation';

interface MovePreviewProps {
  move: Move;
  animate?: boolean;
}

const FACE_TANGENTS: Record<
  Face,
  { u: [number, number, number]; v: [number, number, number] }
> = {
  F: { u: [1, 0, 0], v: [0, 1, 0] },
  B: { u: [-1, 0, 0], v: [0, 1, 0] },
  U: { u: [1, 0, 0], v: [0, 0, -1] },
  D: { u: [1, 0, 0], v: [0, 0, 1] },
  R: { u: [0, 0, -1], v: [0, 1, 0] },
  L: { u: [0, 0, 1], v: [0, 1, 0] },
  M: { u: [0, 0, 1], v: [0, 1, 0] },
  E: { u: [1, 0, 0], v: [0, 0, 1] },
  S: { u: [1, 0, 0], v: [0, 1, 0] },
};

/**
 * Visual-only hint overlay showing:
 * 1. Subtle glowing perimeter highlight around the target face.
 * 2. Exact 3D curved directional arrow matching clockwise / counterclockwise / 180° rotation.
 * Never mutates the mathematical cube state.
 */
export const MovePreview: React.FC<MovePreviewProps> = ({ move, animate = true }) => {
  const arrowGroupRef = useRef<THREE.Group>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const { face, turn } = parseMove(move);
  const color = FACE_COLORS[face];
  const normal = FACE_NORMALS[face];
  const { u, v } = FACE_TANGENTS[face];

  const isSlice = face === 'M' || face === 'E' || face === 'S';

  const { tubeGeo, conePosition, coneQuaternion, planeRotation } = useMemo(() => {
    const radius = isSlice ? 1.88 : 0.92;
    const normalOffset = isSlice ? 0 : 1.62;
    const isCCW = turn === "'";
    const isHalf = turn === '2';

    // Build arc in face's (u, v) plane where u x v = n.
    // Increasing theta = CCW looking directly at face; decreasing theta = CW.
    const startAngle = isCCW ? -Math.PI * 0.15 : Math.PI * 0.75;
    const sweep = isHalf ? Math.PI * 1.35 : Math.PI * 0.95;
    const endAngle = isCCW ? startAngle + sweep : startAngle - sweep;

    const points: THREE.Vector3[] = [];
    const segments = 36;
    const uVec = new THREE.Vector3(...u);
    const vVec = new THREE.Vector3(...v);
    const nVec = new THREE.Vector3(...normal);

    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const theta = startAngle + (endAngle - startAngle) * t;
      const pt = new THREE.Vector3()
        .addScaledVector(uVec, Math.cos(theta) * radius)
        .addScaledVector(vVec, Math.sin(theta) * radius)
        .addScaledVector(nVec, normalOffset);
      points.push(pt);
    }

    const curve = new THREE.CatmullRomCurve3(points);
    const tube = new THREE.TubeGeometry(curve, 36, 0.045, 10, false);

    // Arrowhead direction tangent at endAngle
    const tangent = new THREE.Vector3()
      .addScaledVector(uVec, -Math.sin(endAngle))
      .addScaledVector(vVec, Math.cos(endAngle))
      .multiplyScalar(isCCW ? 1 : -1)
      .normalize();

    const tipPos = points[points.length - 1].clone();
    const quat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      tangent
    );

    // Face highlight quad rotation
    const rotMatrix = new THREE.Matrix4().makeBasis(uVec, vVec, nVec);
    const euler = new THREE.Euler().setFromRotationMatrix(rotMatrix);

    return {
      tubeGeo: tube,
      conePosition: tipPos,
      coneQuaternion: quat,
      planeRotation: euler,
    };
  }, [face, turn, normal, u, v]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (glowRef.current) {
      const mat = glowRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.16 + 0.08 * Math.sin(t * 3.5);
    }
    if (arrowGroupRef.current && animate) {
      const pulse = 1 + 0.045 * Math.sin(t * 4);
      arrowGroupRef.current.scale.setScalar(pulse);
    }
  });

  const framePos: [number, number, number] = isSlice
    ? [0, 0, 0]
    : [normal[0] * 1.54, normal[1] * 1.54, normal[2] * 1.54];

  return (
    <group>
      {/* Glowing face or middle-slice indicator frame */}
      <mesh ref={glowRef} position={framePos} rotation={planeRotation}>
        {isSlice ? (
          <ringGeometry args={[1.64, 1.76, 36]} />
        ) : (
          <ringGeometry args={[1.38, 1.52, 4, 1, Math.PI / 4]} />
        )}
        <meshBasicMaterial
          color={color}
          transparent
          opacity={0.22}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Curved 3D directional arrow */}
      <group ref={arrowGroupRef}>
        <mesh geometry={tubeGeo}>
          <meshStandardMaterial
            color="#ffffff"
            emissive={color}
            emissiveIntensity={0.65}
            roughness={0.2}
          />
        </mesh>
        <mesh position={conePosition} quaternion={coneQuaternion}>
          <coneGeometry args={[0.12, 0.28, 14]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive={color}
            emissiveIntensity={0.85}
            roughness={0.2}
          />
        </mesh>
      </group>
    </group>
  );
};
