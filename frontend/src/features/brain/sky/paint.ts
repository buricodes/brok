import type { Camera } from './Camera.ts';
import type { Graph, Star } from './Graph.ts';

const FULL_TURN = 7;
const GOLD = '#ffd27a';
const FONT = '-apple-system, system-ui, sans-serif';
const TINTS: Record<string, string> = { memory: '#8fb8ff', routine: '#ffb35c' };
const PLAIN = '#9a9a9a';
const NEWS_MS = 2600;
export const STEP_MS = 7000;

export interface Spark {
  bot: Star;
  label: string;
  angle: number;
  startedAt: number;
}
export interface Pulse {
  from: Star;
  to: Star;
  color: string;
  lasts: number;
  startedAt: number;
}
export interface Scene {
  brush: CanvasRenderingContext2D;
  camera: Camera;
  graph: Graph;
  time: number;
  focus: Star | null;
  lit: Set<string> | null;
  answers: Set<string> | null;
}

const hasName = ({ type, quiet }: Star) => (type === 'hub' && !quiet) || type === 'room';
const radiusOf = ({ links }: Star) => Math.min(8, 1.6 + Math.sqrt(links || 1) * 0.75);

function disc(brush: CanvasRenderingContext2D, x: number, y: number, radius: number) {
  brush.beginPath();
  brush.arc(x, y, radius, 0, FULL_TURN);
}

function line(brush: CanvasRenderingContext2D, from: { x: number; y: number }, to: { x: number; y: number }) {
  brush.beginPath();
  brush.moveTo(from.x, from.y);
  brush.lineTo(to.x, to.y);
  brush.stroke();
}

export function paintThreads({ brush, camera, graph, focus, lit }: Scene) {
  brush.lineWidth = 0.5;
  for (const { from, to, kind } of graph.threads) {
    const isLit = lit?.has(from.id) && lit.has(to.id) && (!focus || from === focus || to === focus);
    const usual = kind === 'weave' ? 0.035 : 0.075;
    brush.strokeStyle = `rgba(255,255,255,${isLit ? 0.5 : lit ? 0.025 : usual})`;
    line(brush, camera.toScreen(from), camera.toScreen(to));
  }
}

export function paintDots(scene: Scene) {
  const { brush, camera, graph, lit } = scene;
  for (const star of graph.stars) {
    if (star.type === 'bot') continue;
    const { x, y } = camera.toScreen(star);
    const radius = radiusOf(star) * camera.dotScale;
    brush.globalAlpha = lit && !lit.has(star.id) ? 0.2 : hasName(star) ? 0.95 : 0.75;
    brush.fillStyle = hasName(star)
      ? '#d8d8d8'
      : (TINTS[star.type] ?? (star.type === 'hub' ? '#ffffff' : PLAIN));
    disc(brush, x, y, radius);
    brush.fill();
    paintGlow(scene, star, { x, y, radius });
  }
}

function paintGlow(
  { brush, time, focus, answers }: Scene,
  star: Star,
  { x, y, radius }: { x: number; y: number; radius: number },
) {
  if (!focus && answers?.has(star.id)) {
    brush.globalAlpha = 0.35 + 0.25 * Math.sin(time / 220);
    brush.fillStyle = GOLD;
    disc(brush, x, y, radius * 3.2);
    brush.fill();
  }
  if (star.bornAt && time - star.bornAt < NEWS_MS) {
    const age = (time - star.bornAt) / NEWS_MS;
    brush.globalAlpha = 1 - age;
    brush.strokeStyle = GOLD;
    brush.lineWidth = 1.5;
    disc(brush, x, y, 3 + age * 26);
    brush.stroke();
  }
}

export function paintNames({ brush, camera, graph, focus, lit }: Scene) {
  brush.font = `12px ${FONT}`;
  brush.textAlign = 'center';
  brush.textBaseline = 'top';
  const usual = Math.min(1, Math.max(0, (camera.zoom - 0.35) / 0.3)) * 0.8;
  for (const star of graph.stars) {
    if (star.type === 'bot' || (!hasName(star) && star !== focus)) continue;
    const alpha = star === focus || lit?.has(star.id) ? 1 : lit ? 0.15 : usual;
    if (alpha < 0.03) continue;
    const { x, y } = camera.toScreen(star);
    const top = y + radiusOf(star) * camera.dotScale + 5;
    brush.globalAlpha = alpha;
    brush.lineWidth = 3;
    brush.strokeStyle = '#121212';
    brush.strokeText(star.name, x, top);
    brush.fillStyle = '#e8e8e8';
    brush.fillText(star.name, x, top);
  }
  brush.globalAlpha = 1;
}

export function paintSparks({ brush, camera, time }: Scene, sparks: Spark[]) {
  brush.font = `11px ${FONT}`;
  brush.textBaseline = 'middle';
  for (const { bot, label, angle, startedAt } of sparks) {
    const age = (time - startedAt) / STEP_MS;
    const middle = camera.toScreen(bot);
    const distance = 34 + 46 * Math.min(1, age * 3);
    const x = middle.x + Math.cos(angle) * distance;
    const y = middle.y + Math.sin(angle) * distance;
    const alpha = age < 0.08 ? age / 0.08 : age > 0.75 ? (1 - age) / 0.25 : 1;
    brush.globalAlpha = alpha * 0.5;
    brush.strokeStyle = brush.fillStyle = GOLD;
    brush.lineWidth = 1;
    line(brush, middle, { x, y });
    brush.globalAlpha = alpha;
    disc(brush, x, y, 3);
    brush.fill();
    brush.globalAlpha = alpha * 0.9;
    brush.fillStyle = '#f5f5f5';
    const isLeft = Math.cos(angle) < 0;
    brush.textAlign = isLeft ? 'right' : 'left';
    brush.fillText(label, x + (isLeft ? -7 : 7), y);
  }
}

const ease = (share: number) => (share < 0.5 ? 2 * share * share : 1 - Math.pow(-2 * share + 2, 2) / 2);

export function paintPulses({ brush, camera, time }: Scene, pulses: Pulse[]) {
  for (const { from, to, color, lasts, startedAt } of pulses) {
    const age = (time - startedAt) / lasts;
    const start = camera.toScreen(from);
    const end = camera.toScreen(to);
    const along = (share: number): [number, number] => [
      start.x + (end.x - start.x) * share,
      start.y + (end.y - start.y) * share,
    ];
    brush.strokeStyle = brush.fillStyle = color;
    brush.globalAlpha = 0.5 * (1 - age);
    brush.lineWidth = 1.4;
    line(brush, start, end);
    for (let tail = 0; tail < 6; tail++) {
      brush.globalAlpha = (1 - tail / 6) * (1 - age * 0.3);
      disc(brush, ...along(Math.max(0, ease(age) - tail * 0.025)), 3.2 - tail * 0.4);
      brush.fill();
    }
    brush.globalAlpha = 0.35 * (1 - age);
    disc(brush, ...along(ease(age)), 12);
    brush.fill();
  }
  brush.globalAlpha = 1;
}
