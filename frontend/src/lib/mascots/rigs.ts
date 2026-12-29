import type { ModelPart, Rig, Spot } from './models.ts';
import type { MovingPose } from './MascotMotion.ts';

interface Turn {
  x?: number;
  y?: number;
  z?: number;
}
const NO_TURN: Turn = {};
const SAME_SIZE: Spot = [1, 1, 1];
const NO_MOVE: Spot = [0, 0, 0];
const PAL_FOOT: Spot = [-0.5, 0, 0];

const inDegrees = (radians = 0) => (radians * 180) / Math.PI;

export function around(
  [px, py, pz]: Spot,
  { x, y, z }: Turn,
  [sx, sy, sz]: Spot = SAME_SIZE,
  move: Spot = NO_MOVE,
) {
  return new DOMMatrix()
    .translateSelf(px + move[0], py + move[1], pz + move[2])
    .rotateAxisAngleSelf(0, 1, 0, inDegrees(y))
    .rotateAxisAngleSelf(1, 0, 0, inDegrees(x))
    .rotateAxisAngleSelf(0, 0, 1, inDegrees(z))
    .scaleSelf(sx, sy, sz)
    .translateSelf(-px, -py, -pz);
}

function arm(lift: number, side: 1 | -1, { pivot, isLong }: ModelPart) {
  const up = Math.min(1, Math.max(0, lift / 1.5));
  const reach: Spot = isLong ? NO_MOVE : [side * up * 0.2, -up * 0.24, up * 0.06];
  return around(pivot, { y: -side * lift }, SAME_SIZE, reach);
}
const moved = ({ pivot }: ModelPart, move: Spot) => around(pivot, NO_TURN, SAME_SIZE, move);
const sized = ({ pivot }: ModelPart, size: number, turn = NO_TURN) => around(pivot, turn, [size, size, size]);

const RIGS: Record<Rig, ((pose: MovingPose, part: ModelPart) => DOMMatrix) | null> = {
  body: null,
  flame: null,
  arms: null,
  armL: (pose, part) => arm(pose.armL, -1, part),
  armR: (pose, part) => arm(pose.armR, 1, part),
  footL: (pose, part) => moved(part, [0, 0, pose.foot]),
  footR: (pose, part) => moved(part, [0, 0, pose.foot]),
  head: (pose, { pivot }) => around(pivot, { x: pose.headNod, y: pose.headLean, z: pose.headTurn }),
  antenna: (pose, { pivot }) => around(pivot, { y: pose.sway * 2.4 + pose.headLean }),
  leaf: (pose, { pivot }) => around(pivot, { y: pose.sway * 2.2, x: pose.sway }),
  wingL: (pose, { pivot }) => around(pivot, { y: pose.flap * 0.8, z: -pose.flap * 0.25 }),
  wingR: (pose, { pivot }) => around(pivot, { y: -pose.flap * 0.8, z: pose.flap * 0.25 }),
  tail: (pose, { pivot }) => around(pivot, { z: pose.sway * 2.5 }),
  halo: ({ spin }, { pivot }) => around(pivot, { x: Math.sin(spin) * 0.07, y: Math.cos(spin) * 0.07 }),
  orbit: ({ spin }, { pivot }) => around(pivot, { z: spin }),
  twinkle: ({ spin, spark }, part) =>
    sized(part, 1 + Math.sin(spin * 2.4) * 0.13 + spark * 0.2, { y: Math.sin(spin * 0.9) * 0.18 }),
  float1: ({ spin }, part) => moved(part, [Math.sin(spin * 0.9) * 0.03, 0, Math.sin(spin * 1.3) * 0.07]),
  float2: ({ spin }, part) => moved(part, [Math.cos(spin) * 0.03, 0, Math.sin(spin * 1.1 + 2) * 0.08]),
  float3: ({ spin }, part) => moved(part, [Math.sin(spin + 1) * 0.03, 0, Math.sin(spin * 1.2 + 4) * 0.08]),
  pal: pose => around(PAL_FOOT, { y: -pose.sway * 0.3 }, SAME_SIZE, [0, 0, pose.pal]),
  spark: (pose, part) => sized(part, pose.spark),
};

export function placeOf(part: ModelPart, pose: MovingPose, root: DOMMatrix) {
  const rig = RIGS[part.rig];
  return (rig ? root.multiply(rig(pose, part)) : root).toFloat32Array();
}

export function bendOf({ rig }: ModelPart, pose: MovingPose): [sway: number, bell: number] {
  if (rig === 'flame') return [pose.sway * 1.5, 0];
  return rig === 'arms' ? [0, pose.bell] : [0, 0];
}
