const { execFile } = require('node:child_process');
const { lendClipboard } = require('./clipboard.cjs');
const { BUSY, CHANGED, OFF_LIMITS } = require('./limits.cjs');
const { wait } = require('./timing.cjs');

const PRESSES_WELL = new Set([
  'Button',
  'Link',
  'CheckBox',
  'RadioButton',
  'MenuItem',
  'PopUpButton',
  'MenuButton',
  'DisclosureTriangle',
  'Tab',
  'Switch',
  'Group',
  'Image',
]);
const TEXT_ROLES = new Set(['TextField', 'TextArea', 'SearchField', 'ComboBox']);
const MODIFIER = /\b(cmd|command|ctrl|control|alt|option)\b/i;
const cutShort = (r, what) => (r.cut ? { error: `${what}. ${BUSY}`, cut: true } : r);
const run = (cmd, args) =>
  new Promise(resolve =>
    execFile(cmd, args, { timeout: 15000 }, (e, out, err) =>
      resolve({ ok: !e, text: String(err || out || '').trim() }),
    ),
  );

// Every step first tries to work behind the user's own window, and only then comes to the front.
module.exports = function createSteps({ call, callNow, job, panelRect }) {
  const { state, besideUser, check, currentApp, inFront, point, ready, stopCheck } = job;

  const underPanel = (x, y) => {
    const r = panelRect();
    return !!r && x >= r.x && x <= r.x + r.width && y >= r.y && y <= r.y + r.height;
  };

  async function spot({ x, y }, agreed) {
    if (underPanel(x, y))
      return { error: "Brok's own notch covers that spot. Scroll or move the window first." };
    const at = await call('at', { x, y });
    if (at.own) return { error: "That is Brok's own window, which is off limits." };
    if (at.pid !== state.app.pid) return { error: 'Another window covers that spot.' };
    if (!agreed.includes(at.label || '')) return { covered: { role: at.role, label: at.label || '' } };
    return null;
  }

  async function realClick({ x, y, count = 1, right = false, agreed = [] }) {
    const no = (await ready()) || (await spot({ x, y }, agreed)) || (await ready());
    return no || call('click', { x, y, count, right });
  }

  async function pressItem({ n, role, count = 1, right = false, label = '', agreed = [], place }) {
    const at = await call('where', { n });
    if (at.error) return at;
    await point(at.x, at.y, label);
    const now = await call('where', { n });
    if (now.error) return now;
    if (now.label !== label) return { error: CHANGED };
    if (place === 'menu bar') return inFront(async () => check() || call('barClick', { n }));
    if (PRESSES_WELL.has(role) && count === 1 && !right) {
      const no = stopCheck();
      if (no) return no;
      const r = await call('press', { n });
      if (r.ok) return r;
    }
    if (place) return { error: `“${label}” in the ${place} could not be pressed.` };
    return inFront(() => realClick({ x: now.x, y: now.y, count, right, agreed: [label, ...agreed] }));
  }

  async function focusItem({ n, label = '', agreed = [] }) {
    const at = await call('where', { n });
    if (at.error) return at;
    if (at.label !== label) return { error: CHANGED };
    if (at.secure) return { error: 'secure' };
    await point(at.x, at.y, label);
    const no = await besideUser();
    if (no) return no;
    const f = await call('focusField', { n });
    if (f.ok || f.error) return f;
    if (TEXT_ROLES.has(at.role)) {
      state.softFocus = n;
      return { ok: true };
    }
    return inFront(() => realClick({ x: at.x, y: at.y, agreed: [label, ...agreed] }));
  }

  async function drag({ x, y, toX, toY, agreed = [] }) {
    if (underPanel(toX, toY)) return { error: "Brok's own notch covers that spot." };
    const end = await call('at', { x: toX, y: toY });
    if (end.own || end.pid !== state.app.pid) return { error: 'Another window covers the place to drop it.' };
    const no = (await ready()) || (await spot({ x, y }, agreed)) || (await ready());
    return no || cutShort(await call('drag', { x, y, toX, toY }), 'The drag was cut short');
  }

  const sameName = (a, b) => a.toLowerCase() === b.toLowerCase();
  async function openTarget({ target }) {
    const isLink = /^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith('/');
    const known = new Set(callNow('running').map(a => a.pid));
    const r = await run('/usr/bin/open', ['-g', ...(isLink ? [target] : ['-a', target])]);
    if (!r.ok) return { error: r.text || `Could not open ${target}.` };
    const handler = isLink
      ? callNow('handler', { url: target.startsWith('/') ? `file://${encodeURI(target)}` : target }).bundleId
      : '';
    for (let i = 0; i < 30; i++) {
      await wait(120);
      const apps = callNow('running');
      const app = isLink
        ? apps.find(a => a.bundleId === handler)
        : apps.find(a => sameName(a.name, target)) ||
          apps.find(a => a.name.toLowerCase().includes(target.toLowerCase())) ||
          apps.find(a => !known.has(a.pid));
      if (app && (!isLink || i > 3)) {
        state.app = app;
        return { ok: true };
      }
    }
    return { ok: true };
  }

  const paste = text => lendClipboard(text, () => call('key', { keys: 'cmd+v' }));
  async function typeInFront({ text, replace, html }) {
    const no = await ready();
    if (no) return no;
    const f = await call('focused', { pid: state.app.pid });
    if (f.secure || f.secureInput) return { error: 'secure' };
    if (replace) {
      await call('key', { keys: 'cmd+a' });
      await wait(40);
    }
    const late = check();
    if (late) return late;
    if (html || text.length > 180 || /[\n\t]/.test(text)) return paste({ text, html });
    const r = await call('type', { text });
    return r.cut
      ? { error: `${BUSY} Only the first ${r.typed} of ${text.length} characters went in.`, cut: true }
      : r;
  }
  async function typeText({ text, replace, n, html }) {
    if (html) return inFront(() => typeInFront({ text, replace, html }));
    const no = await besideUser();
    if (no) return no;
    const into = n ?? state.softFocus;
    const r = await call('typeInto', {
      pid: state.app.pid,
      text,
      replace: !!replace,
      ...(into === undefined || into === null ? {} : { n: into }),
    });
    return r.error === 'front' ? inFront(() => typeInFront({ text, replace })) : r;
  }

  async function scrollInFront({ x, y, dy }) {
    if (underPanel(x, y)) return { error: 'Scroll somewhere lower.' };
    const no = await ready();
    if (no) return no;
    if ((await call('at', { x, y })).pid !== state.app.pid)
      return { error: 'Another window covers that spot.' };
    return cutShort(await call('scroll', { x, y, dy }), 'The scroll was cut short');
  }

  const actions = {
    press: pressItem,
    focus: focusItem,
    open: openTarget,
    type: typeText,
    click: a => inFront(() => realClick(a)),
    drag: a => inFront(() => drag(a)),
    key: async ({ keys }) => {
      if (MODIFIER.test(keys)) return inFront(async () => (await ready()) || call('key', { keys }));
      return (await besideUser()) || call('key', { keys, pid: state.app.pid });
    },
    scroll: async ({ x, y, dy }) => {
      const no = stopCheck();
      if (no) return no;
      const r = await call('scrollIn', { pid: state.app.pid, x, y, dy });
      return r.error ? inFront(() => scrollInFront({ x, y, dy })) : r;
    },
    menu: ({ path }) => inFront(async () => (await ready()) || call('menu', { pid: state.app.pid, path })),
    point: ({ x, y, label }) => point(x, y, label, true).then(() => ({ ok: true })),
    wait: ({ ms }) => wait(Math.min(6000, ms || 500)).then(() => ({ ok: true })),
  };

  async function act({ kind, pid, ...args }) {
    const no = stopCheck();
    if (no) return no;
    if (!['type', 'focus'].includes(kind)) state.softFocus = null;
    if (state.app && OFF_LIMITS.has(state.app.bundleId) && kind !== 'open')
      return { error: 'That app holds passwords and is off limits.' };
    if (kind !== 'open' && currentApp()?.pid !== pid) return { error: CHANGED };
    if (!actions[kind]) return { error: `Unknown step ${kind}.` };
    return actions[kind](args);
  }

  return act;
};
