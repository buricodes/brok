import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

export type Places = Map<string, { left: number; top: number }>;

const LINE_INSET = 3;
const STEP_MS = 35;
const GLIDE = { duration: 620, easing: 'cubic-bezier(.2,0,0,1)', fill: 'backwards' } as const;

const ownLines = (page: Element) => [...page.querySelectorAll<HTMLElement>('[data-me]')];

export const placesIn = (page: Element | null): Places =>
  new Map(page && ownLines(page).map(line => [line.dataset.me ?? '', line.getBoundingClientRect()]));

export function glideFrom(before: Places, page: Element | null) {
  if (!page || prefersLessMotion()) return;
  for (const line of ownLines(page)) {
    const name = line.dataset.me ?? '';
    const from = before.get(name);
    if (!from) continue;
    const to = line.getBoundingClientRect();
    const [x, y] = [from.left - to.left, from.top - to.top];
    if (Math.abs(x) < 1 && Math.abs(y) < 1) continue;
    line.animate([{ transform: `translate(${x}px,${y}px)` }, { transform: 'none' }], {
      ...GLIDE,
      delay: Number(name) * STEP_MS,
    });
  }
}

export function linePlaces(field: HTMLTextAreaElement | null): Places {
  const places: Places = new Map();
  if (!field) return places;
  const { left, top } = field.getBoundingClientRect();
  const ruler = rulerFor(field);
  field.value.split('\n').forEach(text => {
    const line = document.createElement('div');
    line.textContent = text || ' ';
    ruler.append(line);
    if (!text.trim()) return;
    const inField = line.offsetTop - field.scrollTop + LINE_INSET;
    places.set(String(places.size), { left, top: top + inField });
  });
  ruler.remove();
  return places;
}

function rulerFor(field: HTMLTextAreaElement) {
  const ruler = document.createElement('div');
  ruler.className = field.className;
  Object.assign(ruler.style, {
    position: 'absolute',
    visibility: 'hidden',
    height: 'auto',
    minHeight: '0',
    margin: '0',
    top: '0',
    width: `${field.clientWidth}px`,
    whiteSpace: 'pre-wrap',
    overflowWrap: 'anywhere',
  });
  field.parentElement?.append(ruler);
  return ruler;
}
