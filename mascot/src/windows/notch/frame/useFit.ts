import { useLayoutEffect, useRef } from 'react';
import { useStore } from '@/lib/Store.ts';
import { mac } from '../bridge.ts';
import { peek } from '../peek/Peek.ts';
import type { NotchState } from '../state/types.ts';
import { topBar } from '../topbar/TopBar.ts';
import { roomFor } from '../topbar/barItems.ts';
import type { BarNews } from '../topbar/types.ts';
import { lookOf } from './lookOf.ts';

const FRESH_MS = 800;
const SLIDE_MS = 420;

interface FrameParts {
  notch: HTMLElement;
  shell: HTMLElement;
  content: HTMLElement;
}

let panelTold = '';
function tellPanel(width: number, height: number, shift: number) {
  const offset = getComputedStyle(document.documentElement).getPropertyValue('--top-offset');
  const x = Math.round((innerWidth - width) / 2 + shift);
  const panel = { x, y: parseFloat(offset) || 0, width, height };
  const words = JSON.stringify(panel);
  if (words === panelTold) return;
  panelTold = words;
  mac().setPanel(panel);
}

let slideTimer: ReturnType<typeof setTimeout> | undefined;
function foldSides(left: number, right: number) {
  const { dataset } = document.body;
  const sides = [String(left), String(right)] as const;
  if ((dataset.left ?? '0') !== sides[0] || (dataset.right ?? '0') !== sides[1]) {
    dataset.slide = '1';
    clearTimeout(slideTimer);
    slideTimer = setTimeout(() => (dataset.slide = '0'), SLIDE_MS);
  }
  [dataset.left, dataset.right] = sides;
}

function fit({ notch, shell, content }: FrameParts, state: NotchState, bar: BarNews) {
  const { view, pending, news, isPicking } = state;
  const isClosed = view === 'closed';
  const look = lookOf(state);
  const { dataset } = document.body;
  dataset.view = view;
  dataset.pending = pending.length ? '1' : '0';
  const room = isClosed && !isPicking && !news.mac ? roomFor(look.width, bar) : null;
  const { width, shift, left, right } = room ?? { width: look.width, shift: 0, left: 0, right: 0 };
  foldSides(left, right);
  content.style.width = `${width}px`;
  const height = look.height ?? Math.ceil(content.scrollHeight);
  notch.style.setProperty('--shift', `${shift}px`);
  notch.style.width = `${width}px`;
  notch.style.height = `${height}px`;
  shell.style.setProperty('--r', `${look.radius}px`);
  shell.style.setProperty('--sh', String(look.shadow ?? 0));
  topBar.settle(isClosed, width);
  if (!isClosed || left || right) peek.close();
  else peek.refresh();
  tellPanel(width, height, shift);
}

export function useFit(state: NotchState) {
  const { bar } = useStore(topBar);
  const notch = useRef<HTMLDivElement>(null);
  const shell = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = content.current;
    element?.classList.add('fresh');
    const timer = setTimeout(() => element?.classList.remove('fresh'), FRESH_MS);
    return () => clearTimeout(timer);
  }, [state.view]);
  useLayoutEffect(() => {
    if (!notch.current || !shell.current || !content.current) return;
    fit({ notch: notch.current, shell: shell.current, content: content.current }, state, bar);
  });
  return { notch, shell, content };
}
