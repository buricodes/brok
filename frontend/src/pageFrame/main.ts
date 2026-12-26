import { addPin, keepPins, listenForComments, redraw, setCommenting } from './commenting.ts';
import { listenToBrok, say, sayFailure } from './line.ts';
import { drawMaps } from './maps/drawMaps.ts';
import { offerTools } from './tools.ts';
import type { FromBrok, Given } from './types.ts';

const WAYS_OUT = ['RTCPeerConnection', 'webkitRTCPeerConnection', 'RTCDataChannel'];

function takeGiven(): Given {
  const holder = window as unknown as { __brok?: Given };
  const given = holder.__brok;
  delete holder.__brok;
  document.currentScript?.remove();
  if (!given) throw new Error('This page was opened without Brok');
  return given;
}

function closeWaysOut() {
  for (const name of WAYS_OUT) Reflect.defineProperty(window, name, { value: undefined });
}

function openLink(event: MouseEvent) {
  const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
  if (!link) return;
  event.preventDefault();
  const address = link.getAttribute('href') ?? '';
  if (!address.startsWith('#')) return say('link', { url: (link as HTMLAnchorElement).href });
  document.getElementById(address.slice(1))?.scrollIntoView({ behavior: 'smooth' });
}

function tellScroll() {
  redraw();
  say('scroll', { y: scrollY });
}

function listenToPage() {
  addEventListener('error', ({ message, lineno }) => {
    if (message) say('error', { text: `${message} (line ${lineno})` });
  });
  addEventListener('unhandledrejection', ({ reason }) => sayFailure(reason));
  addEventListener('scroll', tellScroll, { capture: true, passive: true });
  addEventListener('click', openLink);
  addEventListener('submit', event => event.preventDefault());
  addEventListener('keydown', ({ key }) => {
    if (key === 'Escape') say('esc');
  });
  addEventListener('load', () => say('ready', { h: document.documentElement.scrollHeight }));
}

const given = takeGiven();
closeWaysOut();
const takeReadings = offerTools(given);
listenForComments();
listenToPage();
document.addEventListener('DOMContentLoaded', () => drawMaps(given));
listenToBrok(given.key, (message: FromBrok) => {
  switch (message.type) {
    case 'data':
      takeReadings(message.data);
      return redraw();
    case 'mode':
      return setCommenting(message.on);
    case 'pin':
      return addPin(message.no);
    case 'pins':
      return keepPins(message.keep);
    case 'light':
      return document.documentElement.toggleAttribute('data-light', message.on);
    case 'top':
      return scrollTo(0, message.y);
  }
});
