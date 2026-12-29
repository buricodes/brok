import { MOODS, REST, type MascotMood, type Pose, type PosePart } from './moods.ts';

export interface MascotSeen {
  mood: MascotMood;
  smiles: boolean;
  isLarge: boolean;
  voice: number;
  lid: number;
  gaze: { x: number; y: number } | null;
}
export type MovingPose = Pose & { spin: number; facesYou: boolean };

const PARTS = Object.keys(REST) as PosePart[];
const PULLS: Partial<Record<PosePart, number>> = {
  talk: 520,
  armR: 210,
  armL: 210,
  z: 420,
  squash: 420,
  spark: 170,
  flap: 260,
};
const USUAL_PULL = 120;
const DAMPING = 0.72;
const LONGEST_STEP = 1 / 60;
const LONGEST_FRAME = 0.1;
const BLINK_SECONDS = 0.17;
const STILL = 0.002;
const STILL_SPEED = 0.02;
const USUAL_PACE = 0.6;
const SETTLING_SECONDS = 1.6;

const randomBetween = (least: number, most: number) => least + Math.random() * (most - least);

export class MascotMotion {
  isMoving = true;
  #time = 0;
  #moodSince = 0;
  #given: MascotMood = 'idle';
  #now: Pose = { ...REST };
  #speed: Pose = Object.assign({}, ...PARTS.map(part => ({ [part]: 0 }))) as Pose;
  #glance = { x: 0, y: 0, until: randomBetween(0.6, 4) };
  #blinkAt = randomBetween(1, 5);
  #spin: number;

  constructor(seed: number) {
    this.#spin = (seed % 63) / 10;
  }

  get secondsToNews() {
    return Math.max(0, Math.min(this.#glance.until, this.#blinkAt) - this.#time);
  }

  settle(seen: MascotSeen) {
    for (let step = 0; step < SETTLING_SECONDS / LONGEST_STEP; step++) {
      this.#glance.until = Infinity;
      this.#blinkAt = Infinity;
      this.step(LONGEST_STEP, seen);
    }
    return this.step(0, seen);
  }

  step(seconds: number, seen: MascotSeen): MovingPose {
    this.#time += seconds;
    const mood = this.#moodNow(seen.mood);
    const rules = MOODS[mood];
    const goal = { ...REST, ...rules.pose({ ...seen, time: this.#time - this.#moodSince }) };
    this.#lookAround(goal, mood, seen.gaze);
    for (let left = Math.min(seconds, LONGEST_FRAME); left > 0; left -= LONGEST_STEP)
      this.#pull(goal, Math.min(left, LONGEST_STEP));
    const breathes = seen.isLarge && (mood === 'idle' || mood === 'asleep');
    const isLively = !!rules.isLively || breathes;
    if (isLively) this.#spin += seconds * (rules.pace ?? USUAL_PACE);
    const openness = rules.isAsleep ? 1 : this.#blink();
    this.isMoving = isLively || openness < 1 || !this.#isAt(goal);
    return {
      ...this.#now,
      open: this.#now.open * openness * seen.lid,
      spin: this.#spin,
      facesYou: !!rules.facesYou,
    };
  }

  #moodNow(mood: MascotMood): MascotMood {
    if (mood !== this.#given) {
      this.#given = mood;
      this.#moodSince = this.#time;
    }
    const { lasts, then } = MOODS[mood];
    return lasts && then && this.#time - this.#moodSince > lasts ? then : mood;
  }

  #lookAround(goal: Pose, mood: MascotMood, gaze: MascotSeen['gaze']) {
    const { isAsleep, glances } = MOODS[mood];
    if (isAsleep) return;
    if (gaze) {
      goal.lookX += gaze.x * 0.1;
      goal.lookY += gaze.y * 0.07;
      goal.turn += gaze.x * 0.3;
      return;
    }
    if (this.#time > this.#glance.until) this.#glance = this.#nextGlance();
    if (!glances) return;
    goal.lookX += this.#glance.x * 0.075;
    goal.lookY += this.#glance.y * 0.05;
    goal.turn += this.#glance.x * 0.2;
    goal.headTurn += this.#glance.x * 0.12;
  }

  #nextGlance() {
    const until = this.#time + randomBetween(2.4, 7);
    if (Math.random() < 0.4) return { x: 0, y: 0, until };
    return { x: randomBetween(-1, 1), y: randomBetween(-0.8, 0.8), until };
  }

  #pull(goal: Pose, seconds: number) {
    for (const part of PARTS) {
      const pull = PULLS[part] ?? USUAL_PULL;
      const drag = 2 * DAMPING * Math.sqrt(pull) * this.#speed[part];
      this.#speed[part] += (pull * (goal[part] - this.#now[part]) - drag) * seconds;
      this.#now[part] += this.#speed[part] * seconds;
    }
  }

  #isAt(goal: Pose) {
    return PARTS.every(
      part => Math.abs(goal[part] - this.#now[part]) < STILL && Math.abs(this.#speed[part]) < STILL_SPEED,
    );
  }

  #blink() {
    const share = (this.#time - this.#blinkAt) / BLINK_SECONDS;
    if (share > 1) this.#blinkAt = this.#time + (Math.random() < 0.15 ? 0.12 : randomBetween(3, 8));
    return share > 0 && share < 1 ? 1 - Math.sin(share * Math.PI) * 0.95 : 1;
  }
}
