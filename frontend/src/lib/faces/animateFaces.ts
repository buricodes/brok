import { FaceMotion } from './FaceMotion.ts';

interface FaceBox extends HTMLElement {
  gaze?: [x: number, y: number];
}
export interface FaceRules {
  isAsleep: () => boolean;
  keyOf: (box: HTMLElement) => string;
  isWorking: (box: HTMLElement) => boolean;
}

const FACES = '.face[data-fk] svg, .kf[data-fk] svg';
const FRAME_MS = 20;
const REST_MS = 1000;
const LEAST_REST_MS = 16;
const MOUSE_IS_NEWS_MS = 2600;
const LONGEST_STEP = 0.05;

const motions = new Map<string, FaceMotion>();
const mouse = { x: -10_000, y: -10_000, at: 0 };
let rules: FaceRules | null = null;
let lastFrameAt = 0;
let resting = 0;

function visibleFaces() {
  if (document.hidden || rules?.isAsleep()) return [];
  return [...document.querySelectorAll<SVGElement>(FACES)]
    .map(face => ({ face, frame: face.getBoundingClientRect() }))
    .filter(({ frame }) => frame.width && frame.bottom >= 0 && frame.top <= innerHeight);
}

function motionOf(key: string, now: number) {
  const known = motions.get(key);
  if (known) return known;
  const motion = new FaceMotion(key, now);
  motions.set(key, motion);
  return motion;
}

function turn(face: SVGElement, part: string, transform: string) {
  const piece = face.querySelector(part);
  if (piece && piece.getAttribute('transform') !== transform) piece.setAttribute('transform', transform);
}

function moveFace(face: SVGElement, frame: DOMRect, now: number, seconds: number) {
  const box = face.parentElement as FaceBox;
  const motion = motionOf(rules?.keyOf(box) ?? box.dataset.fk ?? '', now);
  const { body, eyes } = motion.step(now, seconds, {
    center: { x: frame.left + frame.width / 2, y: frame.top + frame.height / 2 },
    mouse,
    gaze: box.gaze,
    lid: Number(box.dataset.lid) || 1,
    isWorking: rules?.isWorking(box) ?? false,
  });
  turn(face, '.fb', body);
  turn(face, '.fe', eyes);
  return motion;
}

function nextFrame() {
  resting = 0;
  requestAnimationFrame(drawFrame);
}
function rest(ms: number) {
  clearTimeout(resting);
  resting = window.setTimeout(nextFrame, ms);
}

function drawFrame(now: number) {
  const seconds = Math.min(LONGEST_STEP, (now - lastFrameAt) / 1000);
  lastFrameAt = now;
  const moved = visibleFaces().map(({ face, frame }) => moveFace(face, frame, now, seconds));
  if (!moved.length) return rest(REST_MS);
  const isMoving = now - mouse.at < MOUSE_IS_NEWS_MS || moved.some(motion => motion.isMoving);
  if (isMoving) return void setTimeout(() => requestAnimationFrame(drawFrame), FRAME_MS);
  const wakesAt = Math.min(now + REST_MS, ...moved.map(motion => motion.wakesAt));
  rest(Math.max(LEAST_REST_MS, wakesAt - now));
}

function followMouse({ clientX, clientY }: PointerEvent) {
  Object.assign(mouse, { x: clientX, y: clientY, at: performance.now() });
  if (!resting) return;
  clearTimeout(resting);
  nextFrame();
}

export function animateFaces(given: FaceRules) {
  const isRunning = !!rules;
  rules = given;
  if (isRunning) return;
  addEventListener('pointermove', followMouse);
  lastFrameAt = performance.now();
  requestAnimationFrame(drawFrame);
}
