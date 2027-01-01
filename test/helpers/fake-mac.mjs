import childProcess from 'node:child_process';
import { loadFresh } from './mac-app.mjs';

export const NOTES = { pid: 10, name: 'Notes', bundleId: 'com.apple.Notes' };
export const BROWSER = { pid: 20, name: 'Brave', bundleId: 'com.brave.Browser' };
export const PASSWORDS = { pid: 30, name: 'Passwords', bundleId: 'com.apple.Passwords' };
const BROK = 'local.brok.mascot';

function picture(shade, cuts, size = { width: 100, height: 80 }) {
  const image = {
    crop: area => {
      cuts.push(area);
      return picture(shade, cuts, area).thumbnail;
    },
    isEmpty: () => false,
    resize: () => image,
    toBitmap: () => Buffer.alloc(400, shade),
    toJPEG: () => Buffer.from('jpeg'),
    getSize: () => size,
  };
  return { id: 'window:7:0', thumbnail: image };
}

export function fakeMac(program) {
  const mac = {
    front: NOTES,
    running: [NOTES, BROWSER, PASSWORDS],
    touched: {
      clicks: 0,
      keys: 0,
      escapes: 0,
      idleMs: 60_000,
      stillMs: 60_000,
      click: { seq: 0, x: 0, y: 0 },
    },
    items: {
      1: { role: 'Button', label: 'Save', x: 100, y: 100 },
      2: { role: 'TextField', label: 'Name', x: 100, y: 200 },
    },
    under: { pid: NOTES.pid, role: 'Button', label: 'Save' },
    behind: { role: 'Button', label: 'Save' },
    refuses: new Set(),
    trusted: true,
    clipboard: { text: 'mine' },
    log: [],
    marks: [],
    shown: [],
    cards: [],
    pointing: [],
    recent: [],
    opened: [],
    activations: 0,
    looks: 0,
    trees: null,
    mouse: { x: 5, y: 5 },
    warped: [],
    picture: null,
    cuts: [],
    answersAfter: 0,
    focusedRole: 'TextField',
    displays: [{ id: 1, workArea: { x: 0, y: 30, width: 1500, height: 900 } }],
    screens: [],
    own: null,
    isAside: false,
    ignoresActivate: 0,
  };
  childProcess.execFile = (file, given, options, done) => {
    if (file.endsWith('osascript')) {
      const answer = mac.script?.(given.slice(2), given[1]);
      done(answer ? null : new Error('no'), answer || '', mac.scriptProblem || '');
      return;
    }
    mac.opened.push(given);
    mac.onOpen?.(given);
    done(mac.openProblem ? new Error('no') : null, '', mac.openProblem || '');
  };
  const answers = {
    front: () => mac.front,
    running: () => mac.running,
    touched: ({ reset }) => {
      if (reset) Object.assign(mac.touched, { clicks: 0, keys: 0 });
      return mac.touched;
    },
    tree: ({ pid }) => ({
      title: 'Window',
      window: { x: 0, y: 0, w: 800, h: 600 },
      items: [1, 2, 3, 4].map(n => ({ n, label: `item ${n}` })),
      pid,
      ...mac.trees?.(mac.looks++),
    }),
    where: ({ n }) => mac.items[n] || { error: 'That item is gone.' },
    at: ({ pid }) => (pid ? { ...mac.behind, pid } : mac.under),
    focused: () => ({ role: mac.focusedRole, selected: '', tail: mac.tail }),
    activate: ({ pid }) => {
      if (mac.activations++ < mac.ignoresActivate) return { ok: true };
      mac.front = mac.running.find(app => app.pid === pid);
      if (pid === mac.own) mac.isAside = false;
      return { ok: true };
    },
    onScreen: () => ({
      bundles: mac.running.filter(app => app !== PASSWORDS || mac.passwordsOpen).map(app => app.bundleId),
    }),
    windowId: () => (mac.picture ? { id: 7 } : {}),
    screens: () => ({ screens: mac.screens }),
    warp: to => void mac.warped.push(to),
    click: () => void mac.onClick?.(),
    keepWindow: ({ pid }) => {
      mac.own = pid || null;
      return { ok: true };
    },
    aside: ({ pid }) => ({ own: mac.own === pid, aside: mac.own === pid && mac.isAside }),
    giveWindowBack: () => {
      mac.isAside = true;
      return { ok: true };
    },
    takeWindow: () => {
      mac.isAside = false;
      return { ok: true };
    },
    windows: ({ pid }) => ({ count: mac.windowCounts?.(pid) ?? 1 }),
    quit: ({ pid }) => {
      mac.running = mac.running.filter(app => app.pid !== pid);
      return { ok: true };
    },
    reveal: ({ text }) => mac.reveal?.(text) || { ok: true },
    focusField: () => mac.line || { ok: true },
    typeInto: () => mac.intoField || (mac.line ? { error: 'front', isLine: true } : { ok: true }),
    taken: () => mac.taken?.() || { ok: true },
    handler: () => ({ bundleId: BROWSER.bundleId }),
  };
  const QUIET = new Set([
    'front',
    'running',
    'touched',
    'tree',
    'where',
    'at',
    'focused',
    'onScreen',
    'handler',
    'windowId',
    'watch',
    'warp',
    'screens',
    'aside',
    'windows',
  ]);
  const answer = (op, given) => {
    if (!QUIET.has(op)) mac.log.push([op, given]);
    if (mac.refuses.has(op)) return { error: op === 'typeInto' ? 'front' : 'refused' };
    return answers[op]?.(given) ?? { ok: true };
  };
  const electron = {
    screen: {
      getCursorScreenPoint: () => mac.mouse,
      getAllDisplays: () => [...mac.displays],
      getDisplayMatching: () => mac.displays[0],
      getDisplayNearestPoint: ({ x }) =>
        mac.displays.find(({ workArea }) => x >= workArea.x && x < workArea.x + workArea.width),
    },
    desktopCapturer: { getSources: async () => (mac.picture ? [picture(mac.picture(), mac.cuts)] : []) },
    systemPreferences: {
      isTrustedAccessibilityClient: () => mac.trusted,
      getMediaAccessStatus: () => 'granted',
    },
    clipboard: {
      availableFormats: () => [],
      readImage: () => ({ isEmpty: () => true }),
      readText: () => mac.clipboard.text || '',
      readHTML: () => mac.clipboard.html || '',
      readRTF: () => '',
      write: value => (mac.clipboard = { ...value }),
      writeText: text => (mac.clipboard = { text }),
      clear: () => (mac.clipboard = {}),
    },
  };
  const { createHands } = loadFresh(program, electron);
  const realInterval = globalThis.setInterval;
  globalThis.setInterval = (...given) => realInterval(...given).unref();
  const hands = createHands({
    brokkit: {
      call: (op, given) => JSON.stringify(answer(op, JSON.parse(given))),
      callAsync: async (op, given) => {
        if (op === 'focused' && mac.answersAfter)
          await new Promise(resolve => setTimeout(resolve, mac.answersAfter));
        return JSON.stringify(answer(op, JSON.parse(given)));
      },
    },
    selfIds: new Set([BROK]),
    lastOther: () => null,
    show: value => mac.shown.push(value),
    mark: value => mac.marks.push(value),
    panelRect: () => ({ x: 300, y: 0, width: 200, height: 30 }),
    card: value => mac.cards.push(value),
    pointing: () => mac.pointing,
    recent: () => mac.recent,
  });
  globalThis.setInterval = realInterval;
  return { mac, hands };
}
