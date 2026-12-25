import type { BrainMap, BrainNews } from '@shared/brain.ts';
import { faceColorOf } from '@/lib/faces/colors.ts';
import { Camera, type Point } from './Camera.ts';
import { coolDown, moveStars } from './forces.ts';
import { Graph, type Star } from './Graph.ts';
import {
  paintDots,
  paintNames,
  paintPulses,
  paintSparks,
  paintThreads,
  STEP_MS,
  type Pulse,
  type Scene,
  type Spark,
} from './paint.ts';

const FIRST_MOVES = 600;
const GLOW_MS = 20_000;
const MOST_SPARKS = 4;
const LONGEST_LABEL = 46;
const NEAR_BOT = 24;
const NEAR_DOT = 9;
const GOLD = '#ffd27a';

const upperFirst = (words: string) => words.replace(/^\w/, letter => letter.toUpperCase());
const labelOf = ({ name, summary }: BrainNews['steps'][number]) =>
  (upperFirst(name.replace(/([a-z])([A-Z])/g, '$1 $2')) + (summary ? `: ${summary}` : '')).slice(
    0,
    LONGEST_LABEL,
  );

export class Sky {
  readonly graph = new Graph();
  readonly camera = new Camera();
  #held: Star | null = null;
  #isDragging = false;
  #hovered: Star | null = null;
  #picked: Star | null = null;
  #canvas: HTMLCanvasElement;
  #botBoxes: ReadonlyMap<string, HTMLElement>;
  #heat = 1;
  #sparks: Spark[] = [];
  #pulses: Pulse[] = [];
  #answers: Set<string> | null = null;
  #glowsUntil = 0;
  #lastAngle = new Map<string, number>();
  #frame = 0;
  #pause = 0;

  constructor(canvas: HTMLCanvasElement, botBoxes: ReadonlyMap<string, HTMLElement>) {
    this.#canvas = canvas;
    this.#botBoxes = botBoxes;
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.#canvas;
    Object.assign(this.camera, { width, height });
    this.#canvas.width = width * devicePixelRatio;
    this.#canvas.height = height * devicePixelRatio;
  }

  take(map: BrainMap) {
    const isFirst = !this.graph.stars.length;
    this.graph.take(map);
    this.#heat = Math.max(this.#heat, isFirst ? 1 : 0.4);
  }

  start() {
    for (let move = 0; move < FIRST_MOVES; move++) this.#move();
    this.camera.fit(this.graph.stars);
    this.#frame = requestAnimationFrame(this.#draw);
  }

  stop() {
    cancelAnimationFrame(this.#frame);
    clearTimeout(this.#pause);
  }

  get held() {
    return this.#held;
  }
  get isOverStar() {
    return !!this.#hovered;
  }
  get picked() {
    return this.#picked;
  }

  pick(id: string) {
    this.#picked = this.graph.find(id) ?? null;
  }

  hover(point: Point | null) {
    this.#hovered = point && this.starAt(point);
    return this.isOverStar;
  }

  grab(point: Point) {
    this.#held = this.starAt(point);
    this.#isDragging = true;
  }

  drag(point: Point, before: Point) {
    if (!this.#held) return this.camera.move(point.x - before.x, point.y - before.y);
    Object.assign(this.#held, this.camera.toWorld(point));
    this.#heat = Math.max(this.#heat, 0.3);
  }

  letGo() {
    this.#held = null;
    this.#isDragging = false;
  }

  starAt(point: Point) {
    let nearest: Star | null = null;
    let shortest = Infinity;
    for (const star of this.graph.stars) {
      const { x, y } = this.camera.toScreen(star);
      const distance = Math.hypot(x - point.x, y - point.y);
      if (distance >= (star.type === 'bot' ? NEAR_BOT : NEAR_DOT) || distance >= shortest) continue;
      shortest = distance;
      nearest = star;
    }
    return nearest;
  }

  showAnswers(ids: string[]) {
    this.#answers = new Set(ids);
    this.#glowsUntil = performance.now() + GLOW_MS;
    this.camera.flyTo(ids.flatMap(id => this.graph.find(id) ?? []));
  }

  forgetAnswers() {
    this.#answers = null;
  }

  tell({ steps, events }: BrainNews) {
    steps.forEach(step => this.#addSpark(step));
    for (const { from, to } of events) this.sendPulse(from, to, 1600);
  }

  sendPulse(fromId: string, toId: string, lasts: number, color?: string) {
    const from = this.graph.find(fromId);
    const to = this.graph.find(toId);
    if (!from || !to) return;
    this.#pulses.push({
      from,
      to,
      lasts,
      color: color ?? (faceColorOf(from.color) || GOLD),
      startedAt: performance.now(),
    });
  }

  #addSpark(step: BrainNews['steps'][number]) {
    const bot = this.graph.find(step.botId);
    if (!bot) return;
    const own = this.#sparks.filter(spark => spark.bot === bot);
    if (own.length >= MOST_SPARKS) this.#sparks = this.#sparks.filter(spark => spark !== own[0]);
    const angle = (this.#lastAngle.get(bot.id) ?? Math.random() * 6.28) + 1.3;
    this.#lastAngle.set(bot.id, angle);
    this.#sparks.push({ bot, label: labelOf(step), angle, startedAt: performance.now() });
  }

  #move() {
    this.#heat = coolDown(this.#heat);
    moveStars(this.graph, this.#heat, this.#held);
  }

  #draw = (time: number) => {
    this.#move();
    if (!this.#isDragging) this.camera.turn();
    this.#paint(time);
    if (!document.hidden && document.hasFocus()) this.#frame = requestAnimationFrame(this.#draw);
    else {
      const rest = this.#pulses.length ? 40 : 250;
      this.#pause = window.setTimeout(() => (this.#frame = requestAnimationFrame(this.#draw)), rest);
    }
  };

  #paint(time: number) {
    const brush = this.#canvas.getContext('2d');
    if (!brush) return;
    const { camera, graph } = this;
    const focus = this.#hovered ?? this.#picked;
    const answers = time < this.#glowsUntil ? this.#answers : null;
    const lit = focus ? new Set([focus.id, ...graph.neighboursOf(focus.id).map(({ id }) => id)]) : answers;
    const scene: Scene = { brush, camera, graph, time, focus, lit, answers };
    brush.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
    brush.clearRect(0, 0, camera.width, camera.height);
    camera.fly(time);
    this.#sparks = this.#sparks.filter(
      ({ bot, startedAt }) => time - startedAt < STEP_MS && graph.find(bot.id) === bot,
    );
    this.#pulses = this.#pulses.filter(({ startedAt, lasts }) => time - startedAt < lasts);
    paintThreads(scene);
    paintDots(scene);
    paintNames(scene);
    this.#placeBots(lit);
    paintSparks(scene, this.#sparks);
    paintPulses(scene, this.#pulses);
  }

  #placeBots(lit: Set<string> | null) {
    for (const [id, box] of this.#botBoxes) {
      const bot = this.graph.find(id);
      if (!bot) continue;
      const { x, y } = this.camera.toScreen(bot);
      Object.assign(box.style, {
        left: `${x}px`,
        top: `${y}px`,
        opacity: lit && !lit.has(id) ? '0.45' : '1',
      });
    }
  }
}
