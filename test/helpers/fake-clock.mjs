const real = {
  Date: globalThis.Date,
  setTimeout: globalThis.setTimeout,
  setInterval: globalThis.setInterval,
  clearTimeout: globalThis.clearTimeout,
  clearInterval: globalThis.clearInterval,
};

class FakeTimer {
  constructor(run, at, every) {
    Object.assign(this, { run, at, every });
  }
  ref() {
    return this;
  }
  unref() {
    return this;
  }
  hasRef() {
    return true;
  }
}

let time = 0;
let timers = new Set();

class FakeDate extends real.Date {
  constructor(...given) {
    if (given.length) super(...given);
    else super(time);
  }
  static now() {
    return time;
  }
}

function add(run, wait, every) {
  const timer = new FakeTimer(run, time + Math.max(1, Number(wait) || 0), every);
  timers.add(timer);
  return timer;
}
const clear = realClear => timer => {
  if (timer instanceof FakeTimer) timers.delete(timer);
  else realClear(timer);
};

export function startFakeClock(at) {
  time = at;
  timers = new Set();
  Object.assign(globalThis, {
    Date: FakeDate,
    setTimeout: (run, wait, ...given) => add(() => run(...given), wait, 0),
    setInterval: (run, wait, ...given) => add(() => run(...given), wait, Math.max(1, Number(wait) || 0)),
    clearTimeout: clear(real.clearTimeout),
    clearInterval: clear(real.clearInterval),
  });
}
export function stopFakeClock() {
  timers = new Set();
  Object.assign(globalThis, real);
}

const nextDue = until =>
  [...timers].filter(timer => timer.at <= until).sort((one, other) => one.at - other.at)[0];

function run(timer) {
  if (timer.every) timer.at = Math.max(timer.at, time) + timer.every;
  else timers.delete(timer);
  timer.run();
}

export function pass(ms) {
  const until = time + ms;
  for (let timer = nextDue(until); timer; timer = nextDue(until)) {
    time = Math.max(time, timer.at);
    run(timer);
  }
  time = until;
}
export function sleep(ms) {
  time += ms;
  for (const timer of [...timers].sort((one, other) => one.at - other.at))
    if (timers.has(timer) && timer.at <= time) run(timer);
}

export const settle = (ms = 20) => new Promise(resolve => real.setTimeout(resolve, ms));
export async function until(check, what) {
  for (let tries = 0; tries < 200; tries++) {
    const found = check();
    if (found) return found;
    await settle(10);
  }
  throw new Error(`Never happened: ${what}`);
}
