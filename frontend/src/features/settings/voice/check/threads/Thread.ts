import type { ThreadLook } from '../mood.ts';
import type { FacePlace } from '../stageLayout.ts';
import { atRest, pull, towards, type Frame, type Moving, type Point } from './motion.ts';
import { braid, pointOn, type Rope } from './rope.ts';

const COLORS = { live: '#ff8fc7', faint: '#a5597f', dull: '#77777b' };
const BEAD_SECONDS = 0.7;
const GROW_SECONDS = 0.8;
const HEAL_SECONDS = 0.45;
const SWALLOWED_AT = 0.92;

export interface ThreadParts {
  near: SVGPathElement;
  far: SVGPathElement;
  glow: SVGPathElement;
}
export interface ThreadFrame extends Frame {
  look: ThreadLook;
  face: FacePlace;
  deviceTop: number | null;
  drag: Point | null;
  words: number;
  age: number;
}
interface Tear {
  outer: Moving;
  inner: Moving;
  healsSince: number | null;
}
interface ThreadEvents {
  onSpark: (at: Point) => void;
  onSwallow: () => void;
}

export class Thread {
  shake = 0;
  #side: 0 | 1;
  #parts: ThreadParts;
  #events: ThreadEvents;
  #end: Moving | null = null;
  #tear: Tear | null = null;
  #beads: number[] = [];
  #words = 0;

  constructor(side: 0 | 1, parts: ThreadParts, events: ThreadEvents) {
    this.#side = side;
    this.#parts = parts;
    this.#events = events;
  }

  draw(frame: ThreadFrame): string {
    const { look, face, deviceTop, time, isStill } = frame;
    this.shake = towards(this.shake, look.level ?? 0, 14, frame);
    if (deviceTop === null) return this.#clear();
    const home = { x: this.#side ? face.width - face.inset : face.inset, y: deviceTop };
    const atFace = { x: face.x + (this.#side ? face.radius : -face.radius) * 0.9, y: face.y };
    const end = this.#moveEnd(home, frame);
    const tip = this.#grow(end, atFace, frame);
    const middle = { x: (home.x + atFace.x) / 2, y: (end.y + face.y) / 2 };
    this.#moveTear(middle, frame);
    const rope: Rope = {
      from: tip,
      to: atFace,
      sag: look.slack ?? 0,
      shake: this.shake,
      side: this.#side,
      time: isStill ? 0 : time,
    };
    this.#drawRope(rope, look);
    this.#addBeads(frame);
    return this.#tear ? '' : this.#drawBeads(rope, time);
  }

  #clear() {
    for (const part of Object.values(this.#parts)) part.setAttribute('d', '');
    this.#end = null;
    return '';
  }

  #moveEnd(home: Point, { drag, passed, isStill }: ThreadFrame) {
    const to = drag ?? home;
    if (!this.#end || isStill) this.#end = atRest(to);
    else pull(this.#end, to, drag ? 700 : 170, drag ? 40 : 13, passed);
    return this.#end;
  }

  #grow(end: Point, atFace: Point, { age, isStill }: ThreadFrame): Point {
    const grown = isStill ? 1 : 1 - (1 - Math.min(1, age / GROW_SECONDS)) ** 3;
    return { x: atFace.x + (end.x - atFace.x) * grown, y: atFace.y + (end.y - atFace.y) * grown };
  }

  #moveTear(middle: Point, { look, time, passed, isStill }: ThreadFrame) {
    const away = this.#side ? 1 : -1;
    if (look.isCut && !this.#tear) {
      this.#tear = {
        outer: { ...middle, speedX: 200 * away, speedY: -140 },
        inner: { ...middle, speedX: -200 * away, speedY: -140 },
        healsSince: null,
      };
      this.#events.onSpark(middle);
    }
    const tear = this.#tear;
    if (!tear) return;
    tear.healsSince = look.isCut ? null : (tear.healsSince ?? time);
    const isHealing = tear.healsSince !== null;
    const pieces = [
      { piece: tear.outer, direction: away },
      { piece: tear.inner, direction: -away },
    ];
    for (const { piece, direction } of pieces) {
      if (isHealing) pull(piece, middle, 210, 17, passed);
      else pull(piece, { x: middle.x + direction * 30, y: middle.y + 74 }, 46, 3.2, passed);
    }
    if (tear.healsSince === null || (!isStill && time - tear.healsSince <= HEAL_SECONDS)) return;
    this.#tear = null;
    this.shake = 1.3;
    this.#events.onSpark(middle);
  }

  #drawRope(rope: Rope, { isDull, isFaint, isCut }: ThreadLook) {
    const { near, far, glow } = this.#parts;
    if (this.#tear) {
      const { outer, inner } = this.#tear;
      const torn = { ...rope, sag: 14, shake: 0 };
      near.setAttribute('d', braid({ ...torn, to: outer }, 'to'));
      far.setAttribute('d', braid({ ...torn, from: inner }, 'from'));
      glow.setAttribute('d', '');
    } else {
      const path = braid({ ...rope, shake: this.shake });
      near.setAttribute('d', path);
      far.setAttribute('d', '');
      glow.setAttribute('d', isDull || isFaint ? '' : path);
      glow.setAttribute('stroke-width', String(5 + this.shake * 9));
    }
    near.setAttribute('stroke', isDull || isCut ? COLORS.dull : isFaint ? COLORS.faint : COLORS.live);
  }

  #addBeads({ words, time, isStill }: ThreadFrame) {
    if (words > this.#words && !isStill) this.#beads.push(time);
    this.#words = words;
    this.#beads = this.#beads.filter(start => time - start < BEAD_SECONDS);
  }

  #drawBeads(rope: Rope, time: number) {
    return this.#beads
      .map(start => {
        const done = (time - start) / BEAD_SECONDS;
        const { x, y } = pointOn(rope, this.#side ? 1 - done * done : done * done);
        if (!this.#side && done > SWALLOWED_AT) this.#events.onSwallow();
        return `M${x} ${y}h.01`;
      })
      .join('');
  }
}
