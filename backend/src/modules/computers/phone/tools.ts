import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { imageMarker } from '../vision.ts';
import { adb, findPhone, listPhones, quote, shell } from './adb.ts';

interface OnPhone {
  serial?: string;
}
interface Tap extends OnPhone {
  x: number;
  y: number;
  long?: boolean;
}
interface Swipe extends OnPhone {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  ms?: number;
}
interface OpenApp extends OnPhone {
  package?: string;
  url?: string;
  filter?: string;
}

const SCREENS = path.join(os.homedir(), 'Brok/screens');
const SWIPE_MS = 300;
const LONG_PRESS_MS = 700;
const BUTTONS: Record<string, number> = {
  home: 3,
  back: 4,
  recents: 187,
  enter: 66,
  delete: 67,
  power: 26,
  volume_up: 24,
  volume_down: 25,
};

const text = (description: string) => ({ type: 'string', description });
const number = (description: string) => ({ type: 'number', description });
const whichPhone = { serial: text('Optional phone id when more than one is connected') };

async function describePhones() {
  const phones = await listPhones();
  return phones.length ? phones.join('\n') : 'No phones connected.';
}

async function showScreen(agentId: string, input: OnPhone) {
  const serial = await findPhone(input.serial);
  const picture = await adb<Buffer>(['exec-out', 'screencap', '-p'], { serial, asBytes: true });
  fs.mkdirSync(SCREENS, { recursive: true });
  const file = path.join(SCREENS, `phone-${Date.now()}.png`);
  fs.writeFileSync(file, picture);
  const size = (await shell(serial, 'wm', 'size')).match(/(\d+)x(\d+)/);
  const about = size ? ` (${size[1]} by ${size[2]} pixels; tap uses these coordinates)` : '';
  return `Phone screen${about}:\n${imageMarker(file)}`;
}

async function tap(agentId: string, input: Tap) {
  const serial = await findPhone(input.serial);
  const x = String(Math.round(input.x));
  const y = String(Math.round(input.y));
  if (input.long) await shell(serial, 'input', 'swipe', x, y, x, y, String(LONG_PRESS_MS));
  else await shell(serial, 'input', 'tap', x, y);
  return `Tapped ${x}, ${y}.`;
}

async function swipe(agentId: string, { serial, ms, ...points }: Swipe) {
  const numbers = [points.x1, points.y1, points.x2, points.y2, ms || SWIPE_MS].map(value =>
    String(Math.round(value)),
  );
  await shell(await findPhone(serial), 'input', 'swipe', ...numbers);
  return 'Swiped.';
}

async function typeText(agentId: string, input: OnPhone & { text: string }) {
  const serial = await findPhone(input.serial);
  await shell(serial, 'input', 'text', quote(String(input.text).replace(/ /g, '%s')));
  return 'Typed.';
}

async function pressButton(agentId: string, { serial, key }: OnPhone & { key: string }) {
  const code = BUTTONS[String(key).toLowerCase()];
  if (!code) return 'Unknown button. Use one of: ' + Object.keys(BUTTONS).join(', ');
  await shell(await findPhone(serial), 'input', 'keyevent', String(code));
  return `Pressed ${key}.`;
}

async function listApps(serial: string, wanted: unknown) {
  const words = String(wanted || '').toLowerCase();
  const apps = (await shell(serial, 'pm', 'list', 'packages', '-3'))
    .split('\n')
    .map(line => line.replace('package:', '').trim())
    .filter(name => name && (!words || name.includes(words)));
  return apps.sort().join('\n') || 'No apps match.';
}

async function openApp(agentId: string, input: OpenApp) {
  const serial = await findPhone(input.serial);
  const { url, package: name } = input;
  if (url) {
    await shell(serial, 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', quote(url));
    return 'Opened the link.';
  }
  if (!name) return listApps(serial, input.filter);
  if (!/^[\w.]+$/.test(name)) return 'That does not look like a package name.';
  await shell(serial, 'monkey', '-p', name, '-c', 'android.intent.category.LAUNCHER', '1');
  return `Opened ${name}.`;
}

export const TOOLS = [
  {
    name: 'phone_devices',
    description:
      'List Android phones connected to this Mac by USB (or adb over Wi-Fi). Phone control needs USB debugging on.',
    inputSchema: { type: 'object', properties: {} },
    run: describePhones,
  },
  {
    name: 'phone_screen',
    description:
      'Take a screenshot of the connected Android phone to see what is on it. Do this before tapping and after each action to check the result.',
    inputSchema: { type: 'object', properties: whichPhone },
    run: showScreen,
  },
  {
    name: 'phone_tap',
    description: 'Tap the Android phone screen at pixel coordinates taken from the latest phone_screen.',
    inputSchema: {
      type: 'object',
      required: ['x', 'y'],
      properties: {
        x: number('X in pixels'),
        y: number('Y in pixels'),
        long: { type: 'boolean', description: 'Long press' },
        ...whichPhone,
      },
    },
    run: tap,
  },
  {
    name: 'phone_swipe',
    description: 'Swipe on the Android phone, for example to scroll. Coordinates in pixels.',
    inputSchema: {
      type: 'object',
      required: ['x1', 'y1', 'x2', 'y2'],
      properties: {
        x1: number(''),
        y1: number(''),
        x2: number(''),
        y2: number(''),
        ms: number('Duration, default 300'),
        ...whichPhone,
      },
    },
    run: swipe,
  },
  {
    name: 'phone_type',
    description: 'Type text into the focused field on the Android phone.',
    inputSchema: {
      type: 'object',
      required: ['text'],
      properties: { text: text('Text to type'), ...whichPhone },
    },
    run: typeText,
  },
  {
    name: 'phone_key',
    description:
      'Press a button on the Android phone: home, back, recents, enter, delete, power, volume_up, volume_down.',
    inputSchema: {
      type: 'object',
      required: ['key'],
      properties: { key: text('Button name'), ...whichPhone },
    },
    run: pressButton,
  },
  {
    name: 'phone_open_app',
    description:
      'Open an app on the Android phone by its package name (for example com.whatsapp), or list installed apps when no package is given. Can also open a link.',
    inputSchema: {
      type: 'object',
      properties: {
        package: text('Package name'),
        url: text('A link to open instead'),
        filter: text('Words to filter the app list'),
        ...whichPhone,
      },
    },
    run: openApp,
  },
];
