const WATCHED_MS = 15_000;
const SOONEST_GUESS_MS = 2000;

interface Sample {
  at: number;
  done: number;
}

export function speedometer(clock = Date.now) {
  let samples: Sample[] = [];
  return {
    note(done: number) {
      const at = clock();
      samples = [...samples.filter(sample => at - sample.at <= WATCHED_MS), { at, done }];
    },
    forget() {
      samples = [];
    },
    secondsFor(rest: number) {
      const first = samples[0];
      const last = samples.at(-1);
      if (!first || !last || last.at - first.at < SOONEST_GUESS_MS || last.done <= first.done) return null;
      return Math.ceil((rest * (last.at - first.at)) / (last.done - first.done) / 1000);
    },
  };
}
