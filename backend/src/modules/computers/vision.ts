import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { mascotGet } from '../../lib/notchLink.ts';
import * as Platform from '../../lib/platform.ts';

interface Block {
  type?: string;
  content?: unknown;
}
interface Message {
  content?: unknown;
}

const MARK = /\[\[image:([^\]]+)\]\]/g;
const IMAGE_ENDING = /\.(png|jpe?g|gif|webp|heic|tiff?|bmp)$/i;
const SCREENS = path.join(os.homedir(), 'Brok/screens');
const LONGEST_SIDE = 1568;
const QUALITY = 80;
const MOST_DISPLAYS = 4;
const SCREENS_KEPT = 30;
const NOT_ALLOWED =
  'Screen Recording permission is needed. Ask the user to enable "Brok" in System Settings > Privacy & Security > Screen & System Audio Recording (the pane has been opened for them), then try again.';
const MEDIA_TYPES: Record<string, string> = {
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
};
const SHOWN_EARLIER = { type: 'text', text: '[an image was shown here earlier]' };

let screenCount = 0;

export const imageMarker = (file: string) => `[[image:${file}]]`;

export function splitImages(text: unknown) {
  const files = [...String(text).matchAll(MARK)].map(match => match[1]!).filter(file => fs.existsSync(file));
  return { text: String(text).replace(MARK, '').trim(), files };
}

export function attachedImages(text: unknown) {
  const names = /Attached files: (.+)$/m.exec(String(text))?.[1]?.split(', ') || [];
  return names.map(name => name.trim()).filter(file => IMAGE_ENDING.test(file) && fs.existsSync(file));
}

export function imageData(file: string) {
  const smaller = path.join(os.tmpdir(), `brok-vision-${process.pid}-${Date.now()}.jpg`);
  try {
    if (Platform.shrinkImage(file, smaller, LONGEST_SIDE, QUALITY))
      return { mediaType: 'image/jpeg', data: fs.readFileSync(smaller).toString('base64') };
    const mediaType = MEDIA_TYPES[path.extname(file).slice(1).toLowerCase()] || 'image/jpeg';
    return { mediaType, data: fs.readFileSync(file).toString('base64') };
  } finally {
    fs.rmSync(smaller, { force: true });
  }
}

export function anthropicImage(file: string) {
  const { mediaType, data } = imageData(file);
  return { type: 'image', source: { type: 'base64', media_type: mediaType, data } };
}
export function openaiImage(file: string) {
  const { mediaType, data } = imageData(file);
  return { type: 'image_url', image_url: { url: `data:${mediaType};base64,${data}` } };
}

function withoutImage(block: Block): Block {
  if (block?.type === 'image' || block?.type === 'image_url') return SHOWN_EARLIER;
  if (block?.type !== 'tool_result' || !Array.isArray(block.content)) return block;
  return { ...block, content: block.content.map(withoutImage) };
}
export function stripImages(history: Message[]) {
  for (const message of history)
    if (Array.isArray(message.content)) message.content = message.content.map(withoutImage);
}

function removeOldScreens() {
  const names = fs
    .readdirSync(SCREENS)
    .filter(name => name.endsWith('.jpg'))
    .sort();
  for (const name of names.slice(0, Math.max(0, names.length - SCREENS_KEPT)))
    fs.rmSync(path.join(SCREENS, name), { force: true });
}

async function takePicture(query: string) {
  const response = await mascotGet('/screen' + query, { forbidden: NOT_ALLOWED });
  fs.mkdirSync(SCREENS, { recursive: true });
  const time = new Date().toISOString().replace(/[:.]/g, '-');
  const file = path.join(SCREENS, `screen-${time}-${++screenCount}.jpg`);
  fs.writeFileSync(file, Buffer.from(await response.arrayBuffer()));
  removeOldScreens();
  return {
    file,
    count: Number(response.headers.get('x-displays')) || 1,
    index: Number(response.headers.get('x-display')) || 0,
    shown: decodeURIComponent(response.headers.get('x-shown') || ''),
    why: response.headers.get('x-why') || '',
  };
}

const WHY: Record<string, string> = {
  selected: 'where they have text selected',
  mouse: 'where their mouse is',
  front: 'the window they are using',
};

export const WHICH_SCREEN = {
  app: { type: 'string', description: 'The app or window they named, for example Slack' },
  screen: {
    type: 'string',
    enum: ['left', 'middle', 'right', 'all'],
    description: 'The screen they named. all only when they ask for every screen',
  },
};

export interface WantedScreen {
  screen?: unknown;
  app?: unknown;
}

export async function captureWanted({ screen, app }: WantedScreen = {}) {
  if (screen === 'all') return captureScreens();
  const query = new URLSearchParams({ chosen: '1' });
  if (app) query.set('app', String(app));
  else if (screen) query.set('place', String(screen));
  const { file, shown, why } = await takePicture(`?${query}`);
  return [{ file, label: `${shown || 'The screen'}${WHY[why] ? ` (${WHY[why]})` : ''}` }];
}

export async function captureScreens() {
  const { file, count, index } = await takePicture('');
  const label = count > 1 ? `Display ${index + 1} of ${count}, where the mouse is` : 'The screen';
  const screens = [{ file, label }];
  for (let display = 0; display < Math.min(count, MOST_DISPLAYS); display++) {
    if (display === index) continue;
    const other = await takePicture(`?display=${display}`).catch(() => null);
    if (other) screens.push({ file: other.file, label: `Display ${display + 1} of ${count}` });
  }
  return screens;
}

export const captureScreen = async () => (await takePicture('')).file;
