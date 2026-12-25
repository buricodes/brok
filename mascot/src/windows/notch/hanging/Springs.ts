import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const STIFFNESS = 440;
const DEPTH_STIFFNESS = 520;
const STEPS = 4;
const LONGEST_FRAME = 0.032;
const STILL = 0.02;
const SLOW = 0.5;

interface Spring {
  now: number;
  speed: number;
  goal: number;
}

export class Springs<Name extends string> {
  private readonly springs: Record<Name, Spring>;
  private readonly names: Name[];
  private readonly paint: (isMoving: boolean) => void;
  private frame = 0;
  private last = 0;

  constructor(start: Record<Name, number>, paint: (isMoving: boolean) => void) {
    this.names = Object.keys(start) as Name[];
    const springs = this.names.map(name => [name, { now: start[name], speed: 0, goal: start[name] }]);
    this.springs = Object.fromEntries(springs) as Record<Name, Spring>;
    this.paint = paint;
  }

  now = (name: Name) => this.springs[name].now;
  goal = (name: Name) => this.springs[name].goal;

  aim(name: Name, goal: number) {
    this.springs[name].goal = goal;
  }
  jump(name: Name, to = this.springs[name].goal) {
    Object.assign(this.springs[name], { now: to, speed: 0 });
  }
  wake() {
    if (this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  private tick = (time: number) => {
    this.frame = 0;
    const seconds = Math.min(LONGEST_FRAME, (time - this.last) / 1000);
    this.last = time;
    const isMoving = this.names.map(name => this.move(name, seconds)).includes(true);
    this.paint(isMoving);
    if (isMoving) this.wakeAgain();
  };
  private wakeAgain() {
    this.frame = requestAnimationFrame(this.tick);
  }

  private move(name: Name, seconds: number) {
    const spring = this.springs[name];
    if (prefersLessMotion()) {
      this.jump(name);
      return false;
    }
    const stiffness = name === 'depth' ? DEPTH_STIFFNESS : STIFFNESS;
    for (let step = 0; step < STEPS; step++) {
      const pull = -2 * Math.sqrt(stiffness) * spring.speed - stiffness * (spring.now - spring.goal);
      spring.speed += (pull * seconds) / STEPS;
      spring.now += (spring.speed * seconds) / STEPS;
    }
    const isStill = Math.abs(spring.now - spring.goal) < STILL && Math.abs(spring.speed) < SLOW;
    if (isStill) this.jump(name);
    return !isStill;
  }
}
