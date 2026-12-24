const { systemPreferences } = require('electron');
const { keepClipboard } = require('./clipboard.cjs');
const createJob = require('./job.cjs');
const { OFF_LIMITS } = require('./limits.cjs');
const createLook = require('./look.cjs');
const createSteps = require('./steps.cjs');
const createTeach = require('./teach.cjs');
const { wait } = require('./timing.cjs');

const JOB_IDLE_MS = 5 * 60_000;
const OK = { ok: true };

module.exports = function createHands({
  brokkit,
  selfIds,
  lastOther,
  show,
  mark,
  panelRect,
  card: putCard,
  pointing = () => null,
}) {
  const call = async (op, given = {}) => JSON.parse(await brokkit.callAsync(op, JSON.stringify(given)));
  const callNow = (op, given = {}) => JSON.parse(brokkit.call(op, JSON.stringify(given)));
  const job = createJob({ call, callNow, selfIds, lastOther, show });
  const act = createSteps({ call, callNow, job, panelRect });

  const operations = {
    ...createLook({ call, callNow, job, pointing }),
    teach: createTeach({ callNow, job, mark }),
    begin({ speed }) {
      if (!systemPreferences.isTrustedAccessibilityClient(false)) return { error: 'accessibility' };
      job.begin(speed);
      return OK;
    },
    async end() {
      await job.end();
      return OK;
    },
    cancel() {
      if (job.state.on) job.state.cancelled = true;
      return OK;
    },
    async act(step) {
      const result = await act(step);
      if (job.state.pace.after && !result?.error) await wait(job.state.pace.after);
      return result;
    },
    quiet: job.quiet,
    handBack: job.handBack,
    draw({ marks = [], replace = false }) {
      mark({ add: marks, replace });
      return OK;
    },
    card({ card }) {
      if (!card?.title) return { error: 'No card.' };
      putCard(card);
      return OK;
    },
    touched: () => ({ stopped: job.interruption() }),
    settle: () => callNow('touched', { reset: true }),
  };

  setInterval(() => {
    const { on, lastCall } = job.state;
    if (on && Date.now() - lastCall > JOB_IDLE_MS) operations.end().catch(() => {});
  }, 30_000);
  return {
    run: async (operation, given) => {
      job.state.lastCall = Date.now();
      return operations[operation] ? operations[operation](given || {}) : { error: 'Unknown operation.' };
    },
  };
};
module.exports.OFF_LIMITS = OFF_LIMITS;
module.exports.keepClipboard = keepClipboard;
