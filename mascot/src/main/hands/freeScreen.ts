import { screen } from 'electron';
import type { Display, Rectangle } from 'electron';
import type { AskMac, Frame, MacApp, SeenScreens } from '../native/types.ts';

const VIDEO = /Audio playing|🔊|Picture in picture|\b(YouTube|Netflix|Twitch|Prime Video|Disney\+)/i;
const MARGIN = 20;
const WIDEST = 1440;
const TALLEST = 1000;

type SeenScreen = NonNullable<SeenScreens['screens']>[number];

const isShowingVideo = (seen?: SeenScreen) => VIDEO.test(seen?.windows?.[0]?.title || '');
const isUsed = (seen?: SeenScreen) => !!seen?.windows?.[0]?.front;

function placeOn({ workArea }: Display): Rectangle {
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

export function isWhereTheyLook(askNow: AskMac, app: MacApp, { x, y, w, h }: Frame) {
  const looksAt = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id;
  const middle = { x: Math.round(x + w / 2), y: Math.round(y + h / 2) };
  if (screen.getDisplayNearestPoint(middle).id !== looksAt) return false;
  const seen = askNow('screens').screens?.find(({ id }) => id === looksAt);
  return seen?.windows?.[0]?.pid === app.pid && !isShowingVideo(seen);
}

export function freePlace(askNow: AskMac): Rectangle {
  const seen = askNow('screens').screens || [];
  const mouse = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id;
  const disturbance = (display: Display) => {
    const here = seen.find(({ id }) => id === display.id);
    return (isShowingVideo(here) ? 4 : 0) + (display.id === mouse ? 2 : 0) + (isUsed(here) ? 1 : 0);
  };
  const [best] = screen
    .getAllDisplays()
    .sort((one, other) => disturbance(one) - disturbance(other) || roomOn(other) - roomOn(one));
  return placeOn(best || screen.getPrimaryDisplay());
}
