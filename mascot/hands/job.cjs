const { screen } = require('electron');
const { BUSY, NEVER_PAUSED } = require('./limits.cjs');
const { wait } = require('./timing.cjs');

const PACE = {
  careful: { glide: 650, after: 500 },
  normal: { glide: 230, after: 0 },
  fast: { glide: 110, after: 0 },
};
const QUIET_MS = 1200;
const FRONT_QUIET_MS = 2500;

// One job at a time: which app Brok works in, and when it has to wait or stop.
module.exports = function createJob({ call, callNow, selfIds, lastOther, show }) {
  const job = { on: false, app: null, window: null, enhanced: new Set(), pace: PACE.normal };
  function appInFront() {
    const front = callNow('front');
    return front.bundleId && !selfIds.has(front.bundleId) ? front : null;
  }
  const stillOpen = app => callNow('running').some(r => r.pid === app.pid);
  const currentApp = () =>
    job.on && job.app && stillOpen(job.app) ? job.app : appInFront() || job.app || lastOther();

  function interruption() {
    if (!job.on) return 'ended';
    if (job.cancelled) return 'stop';
    return callNow('touched').escapes ? 'escape' : null;
  }
  const userMoved = () => {
    const t = callNow('touched');
    return t.clicks || t.keys;
  };

  async function quiet({ ms = QUIET_MS, maxMs = 60000, moves = false } = {}) {
    const started = Date.now();
    for (;;) {
      const stopped = interruption();
      if (stopped) return { stopped };
      const t = callNow('touched');
      if ((moves ? Math.min(t.idleMs, t.stillMs) : t.idleMs) >= ms) break;
      if (Date.now() - started > maxMs) return { error: NEVER_PAUSED };
      await wait(150);
    }
    callNow('touched', { reset: true });
    return { ok: true, waitedMs: Date.now() - started };
  }

  function point(x, y, label = '', hold = false) {
    show({ x, y, label, hold, glide: job.pace.glide });
    return wait(hold ? 0 : job.pace.glide);
  }

  function check() {
    const stopped = interruption();
    if (stopped) return { stopped };
    return userMoved() ? { error: BUSY } : null;
  }

  const stopCheck = () => {
    const stopped = interruption();
    return stopped ? { stopped } : null;
  };
  const sharing = () => appInFront()?.pid === job.app?.pid;
  async function besideUser() {
    const no = stopCheck();
    if (no || !sharing()) return no;
    const q = await quiet();
    return q.stopped || q.error ? q : null;
  }

  async function inFront(fn) {
    const q = await quiet({ ms: FRONT_QUIET_MS, moves: true });
    if (q.stopped || q.error) return q;
    const mouse = screen.getCursorScreenPoint();
    try {
      return await fn();
    } finally {
      await handBack();
      callNow('warp', mouse);
    }
  }

  async function ready() {
    const no = check();
    if (no) return no;
    const front = appInFront();
    if (front?.pid === job.app.pid) return null;
    if (front && !job.giveBack) job.giveBack = front;
    await call('activate', { pid: job.app.pid });
    await wait(250);
    if (appInFront()?.pid !== job.app.pid) return { error: `${job.app.name} did not come to the front.` };
    return check();
  }

  async function handBack() {
    const app = job.giveBack;
    job.giveBack = null;
    if (app && job.app && stillOpen(app) && appInFront()?.pid === job.app.pid)
      await call('activate', { pid: app.pid });
    return { ok: true };
  }

  function begin(speed) {
    Object.assign(job, { on: true, cancelled: false, softFocus: null, lastCall: Date.now() });
    job.pace = PACE[speed] || PACE.normal;
    job.app = currentApp();
    callNow('watch', { on: true });
  }
  async function end() {
    await handBack();
    job.on = false;
    callNow('watch', { on: false });
    await call('release', { pids: [...job.enhanced] });
    job.enhanced.clear();
    job.app = null;
    job.softFocus = null;
    show(null);
  }

  return {
    state: job,
    appInFront,
    begin,
    besideUser,
    check,
    currentApp,
    end,
    handBack,
    inFront,
    interruption,
    point,
    quiet,
    ready,
    stopCheck,
  };
};
