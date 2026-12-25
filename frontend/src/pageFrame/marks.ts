import { boxOf } from './places.ts';

const ROOM = 4;
const STYLE = `
i { position: fixed; left: 0; top: 0; border-radius: 9px; box-shadow: 0 0 0 2px #ff2d96; pointer-events: none }
i.under { box-shadow: 0 0 0 1.5px #ff7fbf; background: #ff2d9614 }
b { position: absolute; right: -9px; top: -9px; min-width: 20px; height: 20px; border-radius: 10px;
  background: #ff2d96; color: #fff; font: 600 11.5px/20px system-ui; text-align: center }`;

export interface Pin {
  element: Element;
  no: number;
}

let layer: ShadowRoot | null = null;

export function openLayer() {
  if (layer) return;
  const cover = document.createElement('div');
  cover.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none';
  document.documentElement.append(cover);
  layer = cover.attachShadow({ mode: 'closed' });
}

function markAround(element: Element, no?: number) {
  const { x, y, w, h } = boxOf(element);
  if (!w) return [];
  const mark = document.createElement('i');
  mark.style.transform = `translate(${x - ROOM}px,${y - ROOM}px)`;
  mark.style.width = `${w + 2 * ROOM}px`;
  mark.style.height = `${h + 2 * ROOM}px`;
  if (no === undefined) mark.className = 'under';
  else mark.append(Object.assign(document.createElement('b'), { textContent: String(no) }));
  return [mark];
}

export function drawMarks(pins: Pin[], under: Element | null) {
  if (!layer) return;
  const style = Object.assign(document.createElement('style'), { textContent: STYLE });
  const pinned = pins
    .filter(({ element }) => element.isConnected)
    .flatMap(({ element, no }) => markAround(element, no));
  const isPinned = pins.some(({ element }) => element === under);
  layer.replaceChildren(style, ...pinned, ...(under && !isPinned ? markAround(under) : []));
}
