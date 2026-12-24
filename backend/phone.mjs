import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { imageMarker } from './vision.mjs';

const DIR = path.join(os.homedir(), 'Brok/screens');
const ADB =
  [
    '/opt/homebrew/bin/adb',
    '/usr/local/bin/adb',
    path.join(os.homedir(), 'Library/Android/sdk/platform-tools/adb'),
  ].find(f => fs.existsSync(f)) || 'adb';
const NO_ADB =
  'Android tools are not installed. Ask the user to run `brew install android-platform-tools` in a terminal, then turn on USB debugging on the phone (Settings, About phone, tap Build number seven times, then Developer options, USB debugging) and plug it in.';

const adb = (args, { serial, timeout = 20000, binary = false } = {}) =>
  new Promise((res, rej) =>
    execFile(
      ADB,
      [...(serial ? ['-s', serial] : []), ...args],
      { timeout, maxBuffer: 64 * 1024 * 1024, encoding: binary ? 'buffer' : 'utf8' },
      (e, out, err) => {
        if (e?.code === 'ENOENT') return rej(new Error(NO_ADB));
        if (e)
          return rej(
            new Error(
              String(err || e.message)
                .trim()
                .split('\n')
                .pop(),
            ),
          );
        res(out);
      },
    ),
  );

async function device(serial) {
  const out = await adb(['devices', '-l']);
  const list = out
    .split('\n')
    .slice(1)
    .map(l => l.trim())
    .filter(Boolean)
    .map(l => {
      const [id, state, ...rest] = l.split(/\s+/);
      return { id, state, model: (rest.find(r => r.startsWith('model:')) || '').slice(6) };
    });
  const ready = list.filter(d => d.state === 'device');
  if (serial) {
    if (!ready.some(d => d.id === serial)) throw new Error(`Phone ${serial} is not connected.`);
    return serial;
  }
  if (!ready.length)
    throw new Error(
      list.some(d => d.state === 'unauthorized')
        ? 'The phone is plugged in but has not allowed this Mac yet. Ask the user to unlock it and tap Allow on the USB debugging prompt.'
        : 'No Android phone is connected. Ask the user to plug it in with USB debugging on.',
    );
  return ready[0].id;
}

const quote = t => "'" + String(t).replace(/'/g, "'\\''") + "'";
const str = d => ({ type: 'string', description: d });
const num = d => ({ type: 'number', description: d });
const ser = { serial: str('Optional phone id when more than one is connected') };

async function shot(s) {
  const png = await adb(['exec-out', 'screencap', '-p'], { serial: s, binary: true });
  fs.mkdirSync(DIR, { recursive: true });
  const f = path.join(DIR, `phone-${Date.now()}.png`);
  fs.writeFileSync(f, png);
  const size = (await adb(['shell', 'wm', 'size'], { serial: s })).match(/(\d+)x(\d+)/);
  return `Phone screen${size ? ` (${size[1]} by ${size[2]} pixels; tap uses these coordinates)` : ''}:\n${imageMarker(f)}`;
}

export const TOOLS = [
  {
    name: 'phone_devices',
    description:
      'List Android phones connected to this Mac by USB (or adb over Wi-Fi). Phone control needs USB debugging on.',
    inputSchema: { type: 'object', properties: {} },
    run: async () => {
      const out = await adb(['devices', '-l']);
      const lines = out
        .split('\n')
        .slice(1)
        .filter(l => l.trim());
      return lines.length ? lines.join('\n') : 'No phones connected.';
    },
  },
  {
    name: 'phone_screen',
    description:
      'Take a screenshot of the connected Android phone to see what is on it. Do this before tapping and after each action to check the result.',
    inputSchema: { type: 'object', properties: ser },
    run: async (a, x) => shot(await device(x.serial)),
  },
  {
    name: 'phone_tap',
    description: 'Tap the Android phone screen at pixel coordinates taken from the latest phone_screen.',
    inputSchema: {
      type: 'object',
      required: ['x', 'y'],
      properties: {
        x: num('X in pixels'),
        y: num('Y in pixels'),
        long: { type: 'boolean', description: 'Long press' },
        ...ser,
      },
    },
    run: async (a, x) => {
      const s = await device(x.serial);
      const X = Math.round(x.x);
      const Y = Math.round(x.y);
      await adb(['shell', 'input', ...(x.long ? ['swipe', X, Y, X, Y, '700'] : ['tap', X, Y]).map(String)], {
        serial: s,
      });
      return `Tapped ${X}, ${Y}.`;
    },
  },
  {
    name: 'phone_swipe',
    description: 'Swipe on the Android phone, for example to scroll. Coordinates in pixels.',
    inputSchema: {
      type: 'object',
      required: ['x1', 'y1', 'x2', 'y2'],
      properties: {
        x1: num(''),
        y1: num(''),
        x2: num(''),
        y2: num(''),
        ms: num('Duration, default 300'),
        ...ser,
      },
    },
    run: async (a, x) => {
      const s = await device(x.serial);
      await adb(
        ['shell', 'input', 'swipe', ...[x.x1, x.y1, x.x2, x.y2, x.ms || 300].map(v => String(Math.round(v)))],
        { serial: s },
      );
      return 'Swiped.';
    },
  },
  {
    name: 'phone_type',
    description: 'Type text into the focused field on the Android phone.',
    inputSchema: { type: 'object', required: ['text'], properties: { text: str('Text to type'), ...ser } },
    run: async (a, x) => {
      const s = await device(x.serial);
      await adb(['shell', 'input', 'text', quote(String(x.text).replace(/ /g, '%s'))], { serial: s });
      return 'Typed.';
    },
  },
  {
    name: 'phone_key',
    description:
      'Press a button on the Android phone: home, back, recents, enter, delete, power, volume_up, volume_down.',
    inputSchema: { type: 'object', required: ['key'], properties: { key: str('Button name'), ...ser } },
    run: async (a, x) => {
      const K = {
        home: 3,
        back: 4,
        recents: 187,
        enter: 66,
        delete: 67,
        power: 26,
        volume_up: 24,
        volume_down: 25,
      };
      const code = K[String(x.key).toLowerCase()];
      if (!code) return 'Unknown button. Use one of: ' + Object.keys(K).join(', ');
      const s = await device(x.serial);
      await adb(['shell', 'input', 'keyevent', String(code)], { serial: s });
      return `Pressed ${x.key}.`;
    },
  },
  {
    name: 'phone_open_app',
    description:
      'Open an app on the Android phone by its package name (for example com.whatsapp), or list installed apps when no package is given. Can also open a link.',
    inputSchema: {
      type: 'object',
      properties: {
        package: str('Package name'),
        url: str('A link to open instead'),
        filter: str('Words to filter the app list'),
        ...ser,
      },
    },
    run: async (a, x) => {
      const s = await device(x.serial);
      if (x.url) {
        await adb(['shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', quote(x.url)], {
          serial: s,
        });
        return 'Opened the link.';
      }
      if (!x.package) {
        const out = await adb(['shell', 'pm', 'list', 'packages', '-3'], { serial: s });
        const f = String(x.filter || '').toLowerCase();
        return (
          out
            .split('\n')
            .map(l => l.replace('package:', '').trim())
            .filter(p => p && (!f || p.includes(f)))
            .sort()
            .join('\n') || 'No apps match.'
        );
      }
      if (!/^[\w.]+$/.test(x.package)) return 'That does not look like a package name.';
      await adb(['shell', 'monkey', '-p', x.package, '-c', 'android.intent.category.LAUNCHER', '1'], {
        serial: s,
      });
      return `Opened ${x.package}.`;
    },
  },
];
