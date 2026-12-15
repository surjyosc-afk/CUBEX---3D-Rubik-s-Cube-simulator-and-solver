import { FACE_AXIS, FACE_NORMALS, type Face, type Move } from '../../utils/constants';
import { parseMove } from '../cube/CubeNotation';

export interface LayerRotationSpec {
  face: Face;
  axis: 'x' | 'y' | 'z';
  layerCoord: -1 | 1;
  targetAngleRad: number;
}

/**
 * Computes the exact 3D rotation axis, layer coordinate, and target angle (radians)
 * for any canonical cube move in Three.js right-handed coordinates.
 */
export function getLayerRotationSpec(move: Move): LayerRotationSpec {
  const { face, turn } = parseMove(move);
  const axis = FACE_AXIS[face];
  const normal = FACE_NORMALS[face];
  const layerCoord = (axis === 'x' ? normal[0] : axis === 'y' ? normal[1] : normal[2]) as -1 | 1;

  // Clockwise looking directly at face with outward normal +layerCoord is -layerCoord * pi/2 around +axis
  let targetAngleRad: number;
  if (turn === '') {
    targetAngleRad = -layerCoord * (Math.PI / 2);
  } else if (turn === "'") {
    targetAngleRad = layerCoord * (Math.PI / 2);
  } else {
    targetAngleRad = -layerCoord * Math.PI;
  }

  return {
    face,
    axis,
    layerCoord,
    targetAngleRad,
  };
}

export function isCubieInLayer(
  position: readonly [number, number, number],
  axis: 'x' | 'y' | 'z',
  layerCoord: -1 | 1
): boolean {
  const idx = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  return position[idx] === layerCoord;
}
