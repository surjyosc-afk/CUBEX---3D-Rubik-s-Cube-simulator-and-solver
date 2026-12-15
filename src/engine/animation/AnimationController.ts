import { FACE_AXIS, FACE_NORMALS, type Face, type Move } from '../../utils/constants';
import { parseMove } from '../cube/CubeNotation';

export interface LayerRotationSpec {
  face: Face;
  axis: 'x' | 'y' | 'z';
  layerCoord: -1 | 0 | 1;
  targetAngleRad: number;
}

function isSliceFace(face: Face): boolean {
  return face === 'M' || face === 'E' || face === 'S';
}

/**
 * Computes the exact 3D rotation axis, layer coordinate (-1, 0, or 1), and target angle (radians)
 * for any canonical cube move (including M, E, S middle slices) in Three.js right-handed coordinates.
 */
export function getLayerRotationSpec(move: Move): LayerRotationSpec {
  const { face, turn } = parseMove(move);
  const axis = FACE_AXIS[face];
  const normal = FACE_NORMALS[face];
  const dirSign = (axis === 'x' ? normal[0] : axis === 'y' ? normal[1] : normal[2]) as -1 | 1;
  const layerCoord: -1 | 0 | 1 = isSliceFace(face) ? 0 : dirSign;

  // Clockwise looking directly along -dirSign is -dirSign * pi/2 around +axis
  let targetAngleRad: number;
  if (turn === '') {
    targetAngleRad = -dirSign * (Math.PI / 2);
  } else if (turn === "'") {
    targetAngleRad = dirSign * (Math.PI / 2);
  } else {
    targetAngleRad = -dirSign * Math.PI;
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
  layerCoord: -1 | 0 | 1
): boolean {
  const idx = axis === 'x' ? 0 : axis === 'y' ? 1 : 2;
  return position[idx] === layerCoord;
}
