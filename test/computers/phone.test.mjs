import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { failure, useFakePrograms } from '../helpers/fake-programs.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

useSandbox();
const ONE_PHONE = 'List of devices attached\nphone1 device usb:1 model:Pixel\n';
let answer = () => ({ out: '' });
let devices = ONE_PHONE;
const started = useFakePrograms(({ program, given }) => {
  if (path.basename(program) !== 'adb') return null;
  return given[0] === 'devices' ? { out: devices } : answer(given);
});
const { Phone } = await import('../../backend/src/modules/computers/index.ts');
const run = (name, input = {}) => Phone.TOOLS.find(tool => tool.name === name).run('nova', input);
const lastCommand = () => started.at(-1).given;

test('the tools for a phone keep their names and order', () => {
  assert.deepEqual(
    Phone.TOOLS.map(tool => tool.name),
    [
      'phone_devices',
      'phone_screen',
      'phone_tap',
      'phone_swipe',
      'phone_type',
      'phone_key',
      'phone_open_app',
    ],
  );
});

test('every tool sends the same command as before', async () => {
  const CALLS = [
    ['phone_tap', { x: 1.4, y: 2.6 }, 'Tapped 1, 3.', ['input', 'tap', '1', '3']],
    ['phone_tap', { x: 1, y: 2, long: true }, 'Tapped 1, 2.', ['input', 'swipe', '1', '2', '1', '2', '700']],
    [
      'phone_swipe',
      { x1: 1, y1: 2, x2: 3, y2: 4.4 },
      'Swiped.',
      ['input', 'swipe', '1', '2', '3', '4', '300'],
    ],
    ['phone_type', { text: "it's me" }, 'Typed.', ['input', 'text', "'it'\\''s%sme'"]],
    ['phone_key', { key: 'Home' }, 'Pressed Home.', ['input', 'keyevent', '3']],
    [
      'phone_open_app',
      { url: "https://example.com/a'b" },
      'Opened the link.',
      ['am', 'start', '-a', 'android.intent.action.VIEW', '-d', "'https://example.com/a'\\''b'"],
    ],
    [
      'phone_open_app',
      { package: 'com.example.app' },
      'Opened com.example.app.',
      ['monkey', '-p', 'com.example.app', '-c', 'android.intent.category.LAUNCHER', '1'],
    ],
  ];
  for (const [name, input, said, command] of CALLS) {
    assert.equal(await run(name, input), said);
    assert.deepEqual(lastCommand(), ['-s', 'phone1', 'shell', ...command]);
  }
});

test('odd names are refused before anything is sent', async () => {
  started.length = 0;
  assert.match(await run('phone_key', { key: 'boom' }), /^Unknown button\. Use one of: home, back, recents/);
  assert.equal(started.length, 0);
  assert.equal(await run('phone_open_app', { package: 'a; rm' }), 'That does not look like a package name.');
  assert.deepEqual(lastCommand(), ['devices', '-l']);
});

test('the installed apps are listed by name', async () => {
  answer = () => ({ out: 'package:com.b\npackage:com.a.shop\n\n' });
  assert.equal(await run('phone_open_app'), 'com.a.shop\ncom.b');
  assert.equal(await run('phone_open_app', { filter: 'SHOP' }), 'com.a.shop');
  assert.equal(await run('phone_open_app', { filter: 'zzz' }), 'No apps match.');
});

test('a picture of the phone comes with its size', async () => {
  answer = given => ({ out: given.includes('screencap') ? Buffer.from('png') : 'Physical size: 1080x2400' });
  const said = await run('phone_screen');
  const [, file] =
    /^Phone screen \(1080 by 2400 pixels; tap uses these coordinates\):\n\[\[image:(.*)\]\]$/.exec(said);
  assert.equal(fs.readFileSync(file, 'utf8'), 'png');
});

test('a phone that is missing, locked or unknown is explained', async () => {
  await assert.rejects(run('phone_screen', { serial: 'other' }), /Phone other is not connected/);
  devices = 'List of devices attached\nphone1 unauthorized\n';
  await assert.rejects(run('phone_screen'), /has not allowed this Mac yet/);
  devices = 'List of devices attached\n';
  await assert.rejects(run('phone_screen'), /No Android phone is connected/);
  assert.equal(await run('phone_devices'), 'No phones connected.');
  devices = ONE_PHONE;
  answer = () => failure('first\nlast words');
  await assert.rejects(run('phone_tap', { x: 1, y: 1 }), /^Error: last words$/);
  answer = () => failure('gone', 'ENOENT');
  await assert.rejects(run('phone_tap', { x: 1, y: 1 }), /Android tools are not installed/);
});
