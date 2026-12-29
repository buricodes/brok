export const REST = {
  z: 0,
  turn: 0,
  lean: 0,
  nod: 0,
  squash: 0,
  headTurn: 0,
  headLean: 0,
  headNod: 0,
  armL: 0,
  armR: 0,
  foot: 0,
  flap: 0,
  sway: 0,
  bell: 0,
  spark: 0,
  pal: 0,
  open: 1,
  arc: 0,
  wide: 1,
  tilt: 0,
  uneven: 0,
  lookX: 0,
  lookY: 0,
  smile: 0,
  talk: 0,
};
export type Pose = typeof REST;
export type PosePart = keyof Pose;

interface Moment {
  time: number;
  smiles: boolean;
  voice: number;
  isLarge: boolean;
}
interface MoodRules {
  pose: (moment: Moment) => Partial<Pose>;
  isLively?: boolean;
  glances?: boolean;
  facesYou?: boolean;
  isAsleep?: boolean;
  pace?: number;
  lasts?: number;
  then?: MascotMood;
}

const wave = (time: number, perSecond: number, shift = 0) =>
  Math.sin((time * perSecond + shift) * Math.PI * 2);
const between = (value: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (value - from) / (to - from)));
const hop = (share: number) => (share > 0 && share < 1 ? 4 * share * (1 - share) : 0);

export type MascotMood =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'working'
  | 'talking'
  | 'needs'
  | 'waiting'
  | 'done'
  | 'stuck'
  | 'asleep';

const smiling = (smiles: boolean) => ({ arc: smiles ? 1 : 0, smile: smiles ? 1 : 0 });

export const MOODS: Record<MascotMood, MoodRules> = {
  idle: {
    glances: true,
    pose: ({ time, smiles, isLarge }) => ({
      ...smiling(smiles),
      bell: 0.5,
      ...(isLarge && { squash: wave(time, 0.28) * 0.012, sway: wave(time, 0.22) * 0.05 }),
    }),
  },
  listening: {
    isLively: true,
    facesYou: true,
    pose: ({ time }) => ({
      wide: 1.14,
      headLean: 0.1,
      lean: 0.07,
      nod: 0.05 + Math.max(0, wave(time, 0.45)) ** 6 * 0.07,
      squash: 0.02 + wave(time, 0.3) * 0.008,
      armL: 0.12,
      armR: 0.12,
      bell: 0.4,
      sway: 0.03,
    }),
  },
  thinking: {
    isLively: true,
    pace: 2.2,
    pose: ({ time }) => ({
      lookX: 0.07 + wave(time, 0.16) * 0.03,
      lookY: 0.09,
      uneven: 0.38,
      headLean: -0.09 + wave(time, 0.2) * 0.03,
      lean: -0.05 + wave(time, 0.2) * 0.03,
      nod: -0.05,
      armR: 0.75 + wave(time, 0.9) * 0.08,
      armL: 0.05,
      sway: wave(time, 0.3) * 0.1,
      bell: 0.6,
      turn: wave(time, 0.1) * 0.1,
    }),
  },
  working: {
    isLively: true,
    pace: 3.4,
    pose: ({ time }) => ({
      open: 0.72,
      lookY: -0.06,
      lookX: wave(time, 0.55) * 0.075,
      nod: 0.09,
      headNod: 0.05,
      z: Math.abs(wave(time, 1.6)) * 0.022,
      squash: wave(time, 3.2) * 0.01,
      armL: 0.35 + wave(time, 3.1) * 0.24,
      armR: 0.35 + wave(time, 3.1, 0.5) * 0.24,
      flap: wave(time, 1.6) * 0.28,
      sway: wave(time, 1.1) * 0.08,
      bell: 1.2,
      pal: wave(time, 1.6) * 0.05,
    }),
  },
  talking: {
    isLively: true,
    facesYou: true,
    pose: ({ time, voice }) => ({
      talk: 0.1 + voice * 0.95,
      z: voice * 0.02,
      squash: voice * 0.03,
      headNod: wave(time, 0.9) * 0.035,
      nod: wave(time, 0.9) * 0.02,
      armR: 0.45 + wave(time, 0.6) * 0.32,
      armL: 0.12 + wave(time, 0.6, 0.4) * 0.1,
      lean: wave(time, 0.3) * 0.03,
      bell: 0.7,
      sway: wave(time, 0.7) * 0.07,
      flap: wave(time, 0.6) * 0.12,
    }),
  },
  needs: {
    isLively: true,
    facesYou: true,
    pace: 1.6,
    lasts: 7.2,
    then: 'waiting',
    pose: ({ time }) => {
      const beat = time % 2.4;
      const up = hop(between(beat, 0.1, 0.5)) + hop(between(beat, 0.5, 0.82)) * 0.55;
      return {
        wide: 1.18,
        spark: 1 + wave(time, 1.25) * 0.08,
        z: up * 0.17,
        squash: up * 0.05 - hop(between(beat, 0.82, 1.02)) * 0.07,
        armR: 1.75 + wave(time, 2.1) * 0.42,
        armL: 0.15 + up * 0.3,
        lean: -0.05,
        headLean: -0.06,
        foot: up * 0.05,
        flap: up * 0.6,
        sway: wave(time, 1.25) * 0.09,
        bell: 1,
        lookY: 0.015,
        pal: up * 0.1,
      };
    },
  },
  waiting: {
    facesYou: true,
    pose: () => ({ wide: 1.18, spark: 1, armR: 1.4, armL: 0.15, lean: -0.05, headLean: -0.06, bell: 0.5 }),
  },
  done: {
    isLively: true,
    facesYou: true,
    pace: 3,
    lasts: 3,
    then: 'idle',
    pose: ({ time }) => {
      const beat = time % 3;
      const up = hop(between(beat, 0.18, 0.78));
      const land = hop(between(beat, 0.78, 1.05));
      return {
        ...smiling(true),
        spark: 0.55 + up * 0.55,
        z: up * 0.24,
        squash: up * 0.07 - hop(between(beat, 0, 0.2)) * 0.12 - land * 0.1,
        armL: 1.35 + up * 0.6,
        armR: 1.35 + up * 0.6,
        foot: -up * 0.05,
        turn: up * 0.18,
        lean: wave(time, 0.67) * 0.05,
        flap: up * 0.9,
        sway: wave(time, 0.67) * 0.1,
        bell: 1.4,
        pal: up * 0.16,
      };
    },
  },
  stuck: {
    glances: false,
    pose: () => ({
      tilt: -0.36,
      open: 0.74,
      lookY: -0.05,
      lookX: -0.03,
      smile: -0.95,
      nod: 0.1,
      headNod: 0.07,
      squash: -0.055,
      armL: -0.2,
      armR: -0.2,
      sway: -0.09,
      bell: 0.2,
      flap: -0.35,
    }),
  },
  asleep: {
    isAsleep: true,
    pose: ({ time, isLarge }) => ({
      arc: -1,
      squash: -0.05 + (isLarge ? wave(time, 0.16) * 0.028 : 0),
      headLean: 0.12,
      headNod: 0.1,
      lean: 0.07,
      nod: 0.06,
      armL: -0.12,
      armR: -0.12,
      sway: 0.05,
      bell: 0.15,
      flap: -0.4,
    }),
  },
};
