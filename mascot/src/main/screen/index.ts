import type { ServerResponse } from 'node:http';
import { desktopCapturer, screen, systemPreferences } from 'electron';
import type { Display } from 'electron';
import { messageOf, writeLog } from '../lib/log.ts';
import { openScreenSettings } from '../lib/openSettings.ts';
import { answerNothing } from '../lib/http.ts';

const WIDEST = 2000;
const QUALITY = 82;

const mayCapture = () => systemPreferences.getMediaAccessStatus('screen') === 'granted';

async function captureDisplay(display: Display) {
  const width = display.size.width * display.scaleFactor;
  const height = display.size.height * display.scaleFactor;
  const scale = Math.min(1, WIDEST / width);
  const thumbnailSize = { width: Math.round(width * scale), height: Math.round(height * scale) };
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize });
  const image = (sources.find(source => source.display_id === String(display.id)) || sources[0])?.thumbnail;
  return image && !image.isEmpty() ? image.toJPEG(QUALITY) : null;
}

async function askForCapture() {
  try {
    await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } });
  } catch {}
  openScreenSettings();
}

async function answerPicture({ searchParams }: URL, response: ServerResponse) {
  const displays = screen.getAllDisplays();
  const underMouse = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  const mouseOn = displays.findIndex(display => display.id === underMouse.id);
  const wanted = searchParams.has('display') ? Number(searchParams.get('display')) : mouseOn;
  const picture = await captureDisplay(displays[wanted] || underMouse);
  if (!picture) return answerNothing(response, 500);
  response.writeHead(200, {
    'content-type': 'image/jpeg',
    'x-displays': String(displays.length),
    'x-display': String(wanted),
    'x-mouse-display': String(mouseOn),
  });
  response.end(picture);
}

export async function serveScreen(url: URL, _request: unknown, response: ServerResponse) {
  if (!mayCapture()) {
    await askForCapture();
    return answerNothing(response, 403);
  }
  try {
    await answerPicture(url, response);
  } catch (error) {
    writeLog(`screen capture failed: ${messageOf(error)}`);
    answerNothing(response, 500);
  }
}

export async function rowOfColours({ id, bounds }: Display, y: number) {
  if (!mayCapture()) return null;
  const thumbnailSize = { width: bounds.width, height: bounds.height };
  const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize });
  const image = sources.find(source => source.display_id === String(id))?.thumbnail;
  if (!image || image.isEmpty()) return null;
  const line = image.crop({ x: 0, y, width: image.getSize().width, height: 1 }).toBitmap();
  return Array.from({ length: Math.floor(line.length / 4) }, (_none, pixel): Colour => [
    line[pixel * 4 + 2] ?? 0,
    line[pixel * 4 + 1] ?? 0,
    line[pixel * 4] ?? 0,
  ]);
}

export type Colour = [number, number, number];
