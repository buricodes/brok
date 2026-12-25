import { say } from './line.ts';
import { drawMarks, openLayer, type Pin } from './marks.ts';
import { boxOf, elementUnder, pathTo, wordsOf } from './places.ts';

const STOPPED_WHILE_COMMENTING = [
  'pointerdown',
  'mousedown',
  'pointerup',
  'mouseup',
  'dblclick',
  'submit',
] as const;

let isCommenting = false;
let under: Element | null = null;
let picked: Element | null = null;
let pins: Pin[] = [];

export const redraw = () => drawMarks(pins, isCommenting ? under : null);

export function setCommenting(isOn: boolean) {
  isCommenting = isOn;
  under = null;
  document.documentElement.style.cursor = isOn ? 'crosshair' : '';
  if (isOn) openLayer();
  redraw();
}

export function addPin(no: number) {
  if (picked) pins.push({ element: picked, no });
  redraw();
}

export function keepPins(kept: number[]) {
  pins = pins.filter(({ no }) => kept.includes(no)).map(pin => ({ ...pin, no: kept.indexOf(pin.no) + 1 }));
  redraw();
}

function stop(event: Event) {
  if (!isCommenting) return false;
  event.preventDefault();
  event.stopImmediatePropagation();
  return true;
}

function pick(event: Event) {
  if (!stop(event)) return;
  picked = elementUnder(event);
  say('pick', {
    path: pathTo(picked),
    text: wordsOf(picked),
    tag: picked.localName,
    box: boxOf(picked),
  });
}

function follow(event: Event) {
  if (!isCommenting) return;
  const element = elementUnder(event);
  if (element === under) return;
  under = element;
  redraw();
}

export function listenForComments() {
  addEventListener('pointermove', follow, true);
  for (const type of STOPPED_WHILE_COMMENTING) addEventListener(type, stop, true);
  addEventListener('click', pick, true);
  addEventListener('resize', redraw);
}
