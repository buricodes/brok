const { wait } = require('./timing.cjs');

const TEACH_MS = 120000;
const TEACH_SLACK = 10;

const isInside = ({ x, y, w, h }, at) =>
  at.x >= x - TEACH_SLACK &&
  at.x <= x + w + TEACH_SLACK &&
  at.y >= y - TEACH_SLACK &&
  at.y <= y + h + TEACH_SLACK;

// Rings a spot and waits until the user clicks there themselves.
module.exports = function createTeach({ callNow, job, mark }) {
  async function nextClick(before) {
    const until = Date.now() + TEACH_MS;
    while (Date.now() < until) {
      const stopped = job.interruption();
      if (stopped) return { stopped };
      const { click } = callNow('touched');
      if (click.seq !== before) return { click };
      await wait(120);
    }
    return { timeout: true };
  }
  return async function teach({ x, y, w, h, label = '' }) {
    const before = callNow('touched').click.seq;
    mark({ add: [{ kind: 'ring', x, y, w, h, text: label }], replace: true, forMs: TEACH_MS });
    try {
      const { click, ...other } = await nextClick(before);
      if (!click) return other;
      if (isInside({ x, y, w, h }, click)) return { ok: true };
      return { elsewhere: { x: Math.round(click.x), y: Math.round(click.y) } };
    } finally {
      mark({ clear: true });
      await wait(400);
      callNow('touched', { reset: true });
    }
  };
};
