import type { MascotName } from '@shared/faces/index.ts';
import cloud from './models/cloud.json';
import dragon from './models/dragon.json';
import flame from './models/flame.json';
import hood from './models/hood.json';
import jellyfish from './models/jellyfish.json';
import moon from './models/moon.json';
import orb from './models/orb.json';
import pair from './models/pair.json';
import planet from './models/planet.json';
import robot from './models/robot.json';
import sprout from './models/sprout.json';
import star from './models/star.json';
import turtle from './models/turtle.json';
import type { Accent, Role } from './paint.ts';

export type Spot = [x: number, y: number, z: number];
export type Rig =
  | 'body'
  | 'flame'
  | 'arms'
  | 'armL'
  | 'armR'
  | 'footL'
  | 'footR'
  | 'head'
  | 'antenna'
  | 'leaf'
  | 'wingL'
  | 'wingR'
  | 'tail'
  | 'halo'
  | 'orbit'
  | 'twinkle'
  | 'float1'
  | 'float2'
  | 'float3'
  | 'pal'
  | 'spark';
export type Screen = [kind: 'box' | 'oval', x: number, y: number, wide: number, tall: number, corner: number];

export interface ModelFace {
  part: string;
  cx: number;
  cz: number;
  gap: number;
  size: number;
  kind: 'ink' | 'screen' | 'lens';
  rest: 'open' | 'smile';
  screen: Screen | null;
  yaw: number;
  c: [x: number, y: number];
  front: number;
}
export interface ModelPart {
  name: string;
  role: Role;
  rig: Rig;
  pivot: Spot;
  turn: boolean;
  verts: string;
  tris: string;
  isLong?: boolean;
}
export interface MascotModel {
  name: MascotName;
  yaw: number;
  low: Spot;
  high: Spot;
  faces: ModelFace[];
  parts: ModelPart[];
}

const MADE: Record<MascotName, unknown> = {
  ...{ cloud, dragon, flame, hood, jellyfish, moon, orb },
  ...{ pair, planet, robot, sprout, star, turtle },
};
export const ACCENTS: Partial<Record<MascotName, Accent>> = {
  pair: { turn: -2.3, light: 0.08 },
  turtle: { turn: 0.12, light: -0.09 },
  dragon: { turn: 0.75, light: 0.06 },
  sprout: { turn: -0.45, light: 0.12 },
};

export function modelNamed(name: MascotName): MascotModel {
  const model = MADE[name] as MascotModel;
  if (name !== 'hood') return model;
  return { ...model, parts: model.parts.map(part => ({ ...part, isLong: true })) };
}
