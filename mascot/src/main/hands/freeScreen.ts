import { screen } from 'electron';
import type { Display, Rectangle } from 'electron';
import type { AskMac, Frame, MacApp, SeenScreens } from '../native/types.ts';
import { displayCalled } from './whichScreen.ts';
import type { ScreenName } from './whichScreen.ts';

const VIDEO = /Audio playing|🔊|Picture in picture|\b(YouTube|Netflix|Twitch|Prime Video|Disney\+)/i;
const MARGIN = 20;
const WIDEST = 1440;
const TALLEST = 1000;

type SeenScreen = NonNullable<SeenScreens['screens']>[number];

export const isVideo = (title = '') => VIDEO.test(title);
const isShowingVideo = (seen?: SeenScreen) => isVideo(seen?.windows?.[0]?.title);
const isUsed = (seen?: SeenScreen) => !!seen?.windows?.[0]?.front;

export function placeOn({ workArea }: Display): Rectangle {
  const width = Math.min(WIDEST, workArea.width - 2 * MARGIN);
  const height = Math.min(TALLEST, workArea.height - 2 * MARGIN);
  return {
    x: Math.round(workArea.x + (workArea.width - width) / 2),
    y: Math.round(workArea.y + (workArea.height - height) / 2),
    width,
    height,
  };
}

const roomOn = (display: Display) => {
  const { width, height } = placeOn(display);
  return width * height;
};

const displayUnderMouse = () => screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id;

export const displayHolding = ({ x, y, w, h }: Frame) =>
  screen.getDisplayNearestPoint({ x: Math.round(x + w / 2), y: Math.round(y + h / 2) });

export function isWhereTheyLook(askNow: AskMac, app: MacApp, frame: Frame) {
  const looksAt = displayUnderMouse();
  if (displayHolding(frame).id !== looksAt) return false;
  const seen = askNow('screens').screens?.find(({ id }) => id === looksAt);
  return seen?.windows?.[0]?.pid === app.pid && !isShowingVideo(seen);
}

function rankDisplays(askNow: AskMac) {
  const seen = askNow('screens').screens || [];
  const mouse = displayUnderMouse();
  const disturbance = (display: Display) => {
    const here = seen.find(({ id }) => id === display.id);
    return (isShowingVideo(here) ? 4 : 0) + (display.id === mouse ? 2 : 0) + (isUsed(here) ? 1 : 0);
  };
  return screen
    .getAllDisplays()
    .map(display => ({ display, disturbs: disturbance(display) }))
    .sort((one, other) => one.disturbs - other.disturbs || roomOn(other.display) - roomOn(one.display));
}

export const calmestDisplay = (askNow: AskMac) =>
  rankDisplays(askNow)[0]?.display || screen.getPrimaryDisplay();

export function freeDisplay(askNow: AskMac) {
  const [best] = rankDisplays(askNow);
  return best && !best.disturbs ? best.display : null;
}

export const displayFor = (askNow: AskMac, name: ScreenName) =>
  name === 'free' ? calmestDisplay(askNow) : displayCalled(name);
