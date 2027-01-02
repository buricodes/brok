import os from 'node:os';
import type { Frame, ScreenItem, Step } from '../types.ts';
import { isBrowserApp } from '../browserApps.ts';
import { MARKS } from './draw.ts';
import { placeOnScreen } from './look.ts';
import { markdownToHtml, markdownToText } from './markdown.ts';
import type { Job } from './types.ts';

const NEEDS_ITEM = new Set(['press', 'focus', 'point', 'show']);
const HAS_OWN_LABEL = new Set(['point', 'show']);
const WEB_ADDRESS = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(?!app\b)[a-z]{2,}(\/|$)/i;
const UNTYPABLE = /[\u0000-\u0008\u000b-\u001f\u007f]/g;
const TINY_DRAG = 6;
const SCROLL_BY = 600;
const UNKNOWN_WINDOW: Frame = { x: 0, y: 0, w: 1200, h: 800 };

function findItem(job: Job, step: Step, given: unknown) {
  if (step.n === undefined) return null;
  const item = job.screen.items?.find(each => each.n === step.n);
  if (!item) throw new Error(`There is no [${given}] on this screen.`);
  return item;
}

function findTextOnScreen(job: Job, text?: string) {
  const wanted = String(text || '')
    .trim()
    .toLowerCase();
  if (!wanted) throw new Error('draw needs n or text.');
  const visible = (job.screen.items || []).filter(item => item.w && item.label);
  const found =
    visible.find(item => item.label.toLowerCase() === wanted) ||
    visible.find(item => item.label.toLowerCase().includes(wanted));
  if (!found) throw new Error(`“${text}” is not on the visible screen. Scroll to it first.`);
  return found;
}

function prepareText(job: Job, step: Step) {
  if (step.copied) {
    if (!job.copied) throw new Error('Nothing is copied yet. Use copy on the page first.');
    Object.assign(step, { text: job.copied, rich: true });
  }
  const text = String(step.text ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(UNTYPABLE, '');
  if (!text) throw new Error('type needs text.');
  const isOnWebPage = isBrowserApp(job.screen.app);
  step.text = step.rich && !isOnWebPage ? markdownToText(text) : text;
  if (step.rich) step.html = markdownToHtml(text, { hasCheckboxes: isOnWebPage });
  else delete step.html;
}

function prepareFind(step: Step) {
  step.text = String(step.text || '').trim();
  if (!step.text) throw new Error('find needs text.');
}

function prepareMenu(step: Step) {
  step.path = (step.path || []).map(String);
  if (!step.path.length) throw new Error('menu needs a path.');
}

function prepareTarget(step: Step) {
  const target = String(step.target || '')
    .trim()
    .replace(/^~(?=\/)/, os.homedir());
  step.target = WEB_ADDRESS.test(target) ? `https://${target}` : target;
}

function prepareQuit(job: Job, step: Step) {
  const wanted = String(step.app || job.screen.app || '')
    .trim()
    .toLowerCase();
  if (!wanted) throw new Error('quit needs app.');
  const names = job.screen.running || [];
  const name =
    names.find(each => each.toLowerCase() === wanted) ||
    names.find(each => each.toLowerCase().includes(wanted));
  if (!name) throw new Error(`“${step.app}” is not open.`);
  step.app = name;
}

function dragOnScreen(job: Job, step: Step): Step {
  const from = placeOnScreen(job, step.x!, step.y!);
  const to = placeOnScreen(job, step.toX!, step.toY!);
  return { ...step, ...from, toX: to.x, toY: to.y };
}

function scrollOnScreen(job: Job, step: Step, item: ScreenItem | null): Step {
  const frame = job.screen.window || UNKNOWN_WINDOW;
  return {
    ...step,
    n: undefined,
    dy: Number(step.dy) || SCROLL_BY,
    x: item ? item.x : Math.round(frame.x + frame.w * 0.55),
    y: item ? item.y : Math.round(frame.y + frame.h * 0.6),
  };
}

const stepOnItem = (step: Step, item: ScreenItem): Step => ({
  ...item,
  ...step,
  x: item.x,
  y: item.y,
  w: item.w,
  h: item.h,
  place: item.place,
  role: item.role,
  label: HAS_OWN_LABEL.has(step.kind) ? step.label || item.label : item.label,
});

const keyOnScreen = (job: Job, step: Step): Step =>
  Number.isFinite(step.x) && Number.isFinite(step.y)
    ? { ...step, ...placeOnScreen(job, step.x!, step.y!) }
    : step;

const isTinyDrag = (step: Step) =>
  step.kind === 'drag' && Math.hypot(step.toX! - step.x!, step.toY! - step.y!) < TINY_DRAG;

export function resolveStep(job: Job, given: Step): Step {
  const step: Step = { ...given };
  if (step.n !== undefined) step.n = Number(step.n);
  const item = findItem(job, step, given.n);
  if (NEEDS_ITEM.has(step.kind) && !item) throw new Error(`${step.kind} needs n, a number from the list.`);
  if (step.kind === 'draw') {
    const mark = MARKS.includes(step.mark!) ? step.mark : 'box';
    return { ...step, mark, at: item || findTextOnScreen(job, step.text) };
  }
  if (step.kind === 'type') prepareText(job, step);
  if (step.kind === 'find') prepareFind(step);
  if (step.kind === 'menu') prepareMenu(step);
  if (step.kind === 'open') prepareTarget(step);
  if (step.kind === 'quit') prepareQuit(job, step);
  if (isTinyDrag(step)) step.kind = 'click';
  if (step.kind === 'click') return { ...step, ...placeOnScreen(job, step.x!, step.y!) };
  if (step.kind === 'key') return keyOnScreen(job, step);
  if (step.kind === 'drag') return dragOnScreen(job, step);
  if (step.kind === 'scroll') return scrollOnScreen(job, step, item);
  return item ? stepOnItem(step, item) : step;
}
