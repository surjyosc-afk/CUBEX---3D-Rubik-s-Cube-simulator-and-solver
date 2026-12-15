export type Face = 'U' | 'D' | 'F' | 'B' | 'R' | 'L';

export type MoveTurn = '' | "'" | '2';

export type Move = `${Face}${MoveTurn}`;

export const FACES: readonly Face[] = ['U', 'D', 'F', 'B', 'R', 'L'] as const;

// Kociemba canonical facelet string order: U -> R -> F -> D -> L -> B
export const KOCIEMBA_FACE_ORDER: readonly Face[] = ['U', 'R', 'F', 'D', 'L', 'B'] as const;

export const ALL_MOVES: readonly Move[] = [
  'U', "U'", 'U2',
  'D', "D'", 'D2',
  'L', "L'", 'L2',
  'R', "R'", 'R2',
  'F', "F'", 'F2',
  'B', "B'", 'B2',
] as const;

export const FACE_COLORS: Record<Face, string> = {
  U: '#F8FAFC', // Crisp White
  D: '#FACC15', // Vivid Yellow
  F: '#22C55E', // Emerald Green
  B: '#2563EB', // Royal Blue
  R: '#EF4444', // Crimson Red
  L: '#F97316', // Bright Orange
};

export const FACE_COLOR_NAMES: Record<Face, string> = {
  U: 'White',
  D: 'Yellow',
  F: 'Green',
  B: 'Blue',
  R: 'Red',
  L: 'Orange',
};

export const FACE_FULL_NAMES: Record<Face, string> = {
  U: 'Up',
  D: 'Down',
  F: 'Front',
  B: 'Back',
  R: 'Right',
  L: 'Left',
};

// Outward unit normal vector for each face in Three.js coordinates (+x=R, +y=U, +z=F)
export const FACE_NORMALS: Record<Face, readonly [number, number, number]> = {
  U: [0, 1, 0],
  D: [0, -1, 0],
  F: [0, 0, 1],
  B: [0, 0, -1],
  R: [1, 0, 0],
  L: [-1, 0, 0],
};

export type SpeedMultiplier = 0.5 | 0.75 | 1 | 2;

export const SPEED_OPTIONS: readonly { value: SpeedMultiplier; label: string; description: string }[] = [
  { value: 0.5, label: '0.5x', description: 'Very slow' },
  { value: 0.75, label: '0.75x', description: 'Relaxed' },
  { value: 1, label: '1x', description: 'Normal' },
  { value: 2, label: '2x', description: 'Fast' },
] as const;

// Baseline 1x quarter-turn duration in ms
export const BASE_QUARTER_TURN_MS = 400;
export const BASE_HALF_TURN_MS = 560;
export const SHUFFLE_QUARTER_TURN_MS = 120;
export const SHUFFLE_HALF_TURN_MS = 160;

export const HINT_INTERVAL_SECONDS = 15;

export const OPPOSITE_FACE: Record<Face, Face> = {
  U: 'D',
  D: 'U',
  F: 'B',
  B: 'F',
  R: 'L',
  L: 'R',
};

export const FACE_AXIS: Record<Face, 'x' | 'y' | 'z'> = {
  R: 'x',
  L: 'x',
  U: 'y',
  D: 'y',
  F: 'z',
  B: 'z',
};
