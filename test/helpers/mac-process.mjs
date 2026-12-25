import { EventEmitter } from 'node:events';
import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pass, startFakeClock } from './fake-clock.mjs';
import { fakeElectron } from './fake-electron.mjs';

const require = createRequire(import.meta.url);
const KEY = Buffer.alloc(24, 7);
const STARTED = 1_800_000_000_000;
const STEP_MS = 10;
const TURNS = 12;
const NOTES = { pid: 10, name: 'Notes', bundleId: 'com.apple.Notes' };
const soon = globalThis.setImmediate;

async function settle() {
  for (let turn = 0; turn < TURNS; turn++) await new Promise(resolve => soon(resolve));
}
export async function advance(ms) {
  await settle();
  for (let gone = 0; gone < ms; gone += STEP_MS) {
    pass(STEP_MS);
    await settle();
  }
}

function macAnswers(mac) {
  const still = { clicks: 0, keys: 0, escapes: 0, idleMs: 60_000, stillMs: 60_000 };
  const usual = {
    front: () => mac.front,
    running: () => mac.running,
    touched: () => ({ ...still, click: { seq: 0, x: 0, y: 0 } }),
    rightHit: () => ({ seq: 0, x: 0, y: 0 }),
    dragState: () => ({}),
    topBar: () => ({ shown: false }),
    micApps: () => ({ apps: [] }),
    scrolled: () => ({ x: 0, y: 0, dx: 0, dy: 0 }),
    screens: () => ({ front: mac.front, screens: [] }),
    selection: () => ({ known: true, text: 'some words', editable: true }),
    access: () => ({ status: 'granted' }),
    under: () => ({}),
    chosenFiles: () => ({ files: [] }),
    barItems: () => ({}),
    sound: () => ({ devices: [] }),
    focused: () => ({}),
    focus: () => ({}),
    at: () => ({}),
  };
  return (name, given) => {
    const own = mac.answers[name];
    if (own) return typeof own === 'function' ? own(given) : own;
    return usual[name]?.(given) ?? { ok: true };
  };
}

function nativeHelpers(mac) {
  const answer = macAnswers(mac);
  const asked = (name, given) => {
    mac.note('mac', name, JSON.parse(given));
    return JSON.stringify(answer(name, JSON.parse(given)));
  };
  return {
    'brokkit.node': { call: asked, callAsync: async (name, given) => asked(name, given) },
    'keytap.node': {
      mods: () => mac.keys,
      trusted: () => true,
      typeText: text => mac.note('type', text),
      backspace: count => mac.note('backspace', count),
      pressCmdV: () => mac.note('paste'),
      pressCmdC() {},
      focusContext: () => mac.context,
    },
  };
}

function programs(mac) {
  const start = (name, given) => {
    mac.note('program', path.basename(name), given);
    const child = Object.assign(new EventEmitter(), { unref() {}, kill() {} });
    return Object.assign(child, { stdin: { write() {}, end() {} } });
  };
  return {
    spawn: start,
    spawnSync: start,
    execFile(name, given, options, done = options) {
      const [error, output = '', problem = ''] = mac.program(name, given);
      soon(() => done(error, output, problem));
      return start(name, given);
    },
  };
}

function network(mac) {
  const connect = () => {
    const line = Object.assign(new EventEmitter(), { destroy() {}, setTimeout() {} });
    soon(() => line.emit(mac.isBrokUp ? 'connect' : 'error', new Error('closed')));
    return line;
  };
  const createServer = answer => {
    mac.answerRequest = answer;
    return Object.assign(new EventEmitter(), {
      listen(port, host, ready) {
        mac.note('listen', port, host);
        ready?.();
      },
    });
  };
  globalThis.fetch = async (url, { method = 'GET', headers, body } = {}) => {
    mac.note('ask Brok', String(url), method, headers, body && JSON.parse(body));
    const answer = mac.brok(String(url), body && JSON.parse(body));
    return { ok: true, status: 200, json: async () => answer, text: async () => JSON.stringify(answer) };
  };
  return { net: { ...require('node:net'), connect }, http: { createServer } };
}

function swapModules(mac, folder) {
  const { net, http } = network(mac);
  const programsHere = programs(mac);
  const crypto = { ...require('node:crypto'), randomBytes: () => KEY };
  const swapped = { electron: mac.electron, net, http, child_process: programsHere, crypto };
  const helpers = nativeHelpers(mac);
  const load = Module._load;
  Module._load = (name, ...rest) => {
    const known = String(name).replace(/^node:/, '');
    return swapped[known] ?? helpers[path.basename(known)] ?? load(name, ...rest);
  };
  process.env.HOME = folder;
}

function talkTo(mac) {
  const fromNotch = () => ({ sender: mac.sender ?? mac.windows[0].webContents });
  return {
    async say(channel, ...given) {
      mac.channels.get(channel)(fromNotch(), ...given);
      await settle();
    },
    async ask(channel, ...given) {
      let answer;
      Promise.resolve(mac.questions.get(channel)(fromNotch(), ...given)).then(found => (answer = { found }));
      for (let tries = 0; tries < 2000 && !answer; tries++) await advance(STEP_MS);
      return answer?.found;
    },
    async request(method, url, body, key = KEY.toString('base64url')) {
      const text = typeof body === 'string' ? body : JSON.stringify(body ?? {});
      const asked = Object.assign(Readable.from([Buffer.from(text)]), {
        url,
        method,
        headers: { authorization: `Bearer ${key}` },
      });
      const answer = {};
      const response = {
        writeHead: (status, headers = {}) => Object.assign(answer, { status, headers }),
        end: content => Object.assign(answer, { isDone: true, body: content }),
      };
      Promise.resolve(mac.answerRequest(asked, response)).catch(() => (answer.isBroken = true));
      for (let tries = 0; tries < 12_000 && !answer.isDone && !answer.isBroken; tries++)
        await advance(STEP_MS);
      const isJson = answer.headers?.['content-type'] === 'application/json';
      return { ...answer, body: isJson ? JSON.parse(answer.body) : answer.body };
    },
  };
}

export async function startMacApp(program, { folder, prepare = () => {} }) {
  const mac = {
    log: [],
    note: (...given) => mac.log.push(given),
    channels: new Map(),
    questions: new Map(),
    shortcuts: new Map(),
    answers: {},
    media: { screen: 'granted', microphone: 'granted' },
    mouse: { x: 700, y: 500 },
    front: NOTES,
    running: [NOTES],
    context: { title: 'Doc', before: 'hello', selected: '' },
    keys: 0,
    clipboard: 'mine',
    isTrusted: true,
    isBrokUp: true,
    script: () => null,
    program: () => [null, ''],
    brok: () => ({}),
    ready: Promise.resolve(),
  };
  for (const place of ['Brok', 'Library/Application Support/Brok'])
    fs.mkdirSync(path.join(folder, place), { recursive: true });
  startFakeClock(STARTED);
  mac.electron = fakeElectron(mac, folder);
  mac.windows = mac.electron.BrowserWindow.all;
  swapModules(mac, folder);
  prepare(mac);
  require(program);
  await advance(6000);
  return Object.assign(mac, talkTo(mac), { advance });
}
