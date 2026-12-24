const { screen, desktopCapturer, systemPreferences } = require('electron');
const { OFF_LIMITS } = require('./limits.cjs');
const { wait } = require('./timing.cjs');

const SHOT_MAX_EDGE = 1960;

// What Brok can see: the window as a list, a picture of it, and what the user points at.
module.exports = function createLook({ call, callNow, job, pointing }) {
  const { state, appInFront, currentApp } = job;

  async function readWindow(app) {
    state.enhanced.add(app.pid);
    return call('tree', { pid: app.pid });
  }

  const fingerprint = t =>
    `${t.title}|${(t.items || []).length}|${(t.items || [])
      .slice(0, 60)
      .map(i => i.label)
      .join('')}`;
  async function settledWindow(app, patienceMs) {
    const until = Date.now() + patienceMs;
    let tree = await readWindow(app);
    let last = fingerprint(tree);
    while (Date.now() < until) {
      await wait(160);
      tree = await readWindow(app);
      const now = fingerprint(tree);
      if (now === last && (tree.items || []).length > 3) break;
      last = now;
    }
    return tree;
  }

  async function see({ patienceMs = 700 }) {
    state.softFocus = null;
    const app = currentApp();
    if (!app) return { app: '', items: [], running: callNow('running').map(r => r.name) };
    state.app = app;
    const running = callNow('running').map(r => r.name);
    if (OFF_LIMITS.has(app.bundleId)) return { app: app.name, offLimits: true, running, items: [] };
    const tree = await settledWindow(app, patienceMs);
    state.window = tree.window || null;
    return { ...tree, app: app.name, bundleId: app.bundleId, pid: app.pid, running };
  }

  async function windowShot(w) {
    const found = callNow('windowId', { pid: state.app.pid, x: w.x, y: w.y, w: w.w, h: w.h });
    if (!found.id) return null;
    const scale = Math.min(2, SHOT_MAX_EDGE / Math.max(w.w, w.h));
    const sources = await desktopCapturer
      .getSources({
        types: ['window'],
        thumbnailSize: { width: Math.round(w.w * scale), height: Math.round(w.h * scale) },
      })
      .catch(() => []);
    const src = sources.find(s => s.id.startsWith(`window:${found.id}:`));
    if (!src || src.thumbnail.isEmpty()) return null;
    const got = src.thumbnail.getSize();
    return {
      jpeg: src.thumbnail.toJPEG(80).toString('base64'),
      width: got.width,
      height: got.height,
      originX: w.x,
      originY: w.y,
      perPixel: w.w / got.width,
    };
  }

  async function shot() {
    if (systemPreferences.getMediaAccessStatus('screen') !== 'granted') return { error: 'screen' };
    if (callNow('onScreen').bundles.some(b => OFF_LIMITS.has(b)))
      return {
        error: 'A password app is open on the screen, so no picture was taken. It has to be closed first.',
      };
    const w = state.window;
    const own = w && state.app ? await windowShot(w) : null;
    if (own) return own;
    const d = w
      ? screen.getDisplayMatching({
          x: Math.round(w.x),
          y: Math.round(w.y),
          width: Math.round(w.w),
          height: Math.round(w.h),
        })
      : screen.getPrimaryDisplay();
    const scale = Math.min(1, SHOT_MAX_EDGE / Math.max(d.size.width, d.size.height));
    const size = { width: Math.round(d.size.width * scale), height: Math.round(d.size.height * scale) };
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
    const src = sources.find(s => s.display_id === String(d.id)) || sources[0];
    if (!src || src.thumbnail.isEmpty()) return { error: 'The screen could not be captured.' };
    const got = src.thumbnail.getSize();
    return {
      jpeg: src.thumbnail.toJPEG(80).toString('base64'),
      width: got.width,
      height: got.height,
      originX: d.bounds.x,
      originY: d.bounds.y,
      perPixel: d.size.width / got.width,
    };
  }

  async function liveState({ n, x, y }) {
    const app = currentApp();
    if (!app) return { app: null };
    state.app = app;
    const [focused, target, under] = [
      await call('focused', { pid: app.pid }),
      n === undefined ? null : await call('where', { n }),
      x === undefined ? null : await call('at', { x, y }),
    ];
    return {
      app: { name: app.name, bundleId: app.bundleId, pid: app.pid },
      offLimits: OFF_LIMITS.has(app.bundleId),
      focused,
      target,
      under,
    };
  }

  async function pointed() {
    const mouse = screen.getCursorScreenPoint();
    const under = await call('at', mouse);
    const owner = callNow('running').find(r => r.pid === under.pid);
    const front = appInFront();
    const focused = front && !OFF_LIMITS.has(front.bundleId) ? await call('focused', { pid: front.pid }) : {};
    const doc =
      front && !OFF_LIMITS.has(front.bundleId)
        ? await call('focus', { pid: front.pid }).catch(() => ({}))
        : {};
    return {
      mouse,
      app: owner?.name || '',
      offLimits: !!owner && OFF_LIMITS.has(owner.bundleId),
      under: under.own ? null : { role: under.role || '', label: under.label || '' },
      selected: focused.selected || '',
      selectedIn: focused.selected ? front.name : '',
      document: /^file:/i.test(doc.document || '')
        ? decodeURIComponent(doc.document.replace(/^file:\/\//i, ''))
        : '',
      documentIn: front?.name || '',
      during: (pointing() || []).filter(i => !OFF_LIMITS.has(i.bundleId)).map(({ bundleId, ...i }) => i),
    };
  }

  return { see, shot, live: liveState, pointed };
};
