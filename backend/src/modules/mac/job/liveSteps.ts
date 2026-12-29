import { now } from '../../../lib/store.ts';
import type { Step } from '../types.ts';
import { beginAct } from './beginAct.ts';
import { runSteps, type StepsDone } from './runSteps.ts';
import { StepReader } from './stepReader.ts';
import type { Job } from './types.ts';

class StepQueue {
  readonly #waiting: Step[] = [];
  #isClosed = false;
  #wake = () => {};

  push(step: Step) {
    this.#waiting.push(step);
    this.#wake();
  }

  close() {
    this.#isClosed = true;
    this.#wake();
  }

  async *[Symbol.asyncIterator]() {
    for (;;) {
      const step = this.#waiting.shift();
      if (step) yield step;
      else if (this.#isClosed) return;
      else
        await new Promise<void>(resolve => {
          this.#wake = resolve;
        });
    }
  }
}

export class LiveSteps {
  readonly #job: Job;
  readonly #queue = new StepQueue();
  readonly #reader = new StepReader();
  #followed: { index: number; name: string } | null = null;
  #isBroken = false;
  #done: Promise<StepsDone> | null = null;
  readonly steps: Step[] = [];
  startedAt = 0;

  constructor(job: Job) {
    this.#job = job;
  }

  get hasStarted() {
    return !!this.#done;
  }

  hear(call: { index: number; name: string }, part: string) {
    this.#followed ||= call;
    if (this.#followed.name !== 'act' || this.#followed.index !== call.index || this.#isBroken) return;
    try {
      for (const step of this.#reader.read(part)) this.#start(step);
    } catch {
      this.#isBroken = true;
    }
  }

  async finish(all: Step[]): Promise<StepsDone> {
    for (const step of all.slice(this.steps.length)) this.#start(step);
    const isCutOff = all.length < this.steps.length;
    const done = await this.settle();
    if (isCutOff) done.log.push('Your answer was cut off here. Go on from the new list.');
    return done;
  }

  async settle(): Promise<StepsDone> {
    this.#queue.close();
    return (await this.#done) || { log: [], wantsPicture: false, hasFailed: false };
  }

  #start(step: Step) {
    this.steps.push(step);
    this.#queue.push(step);
    if (this.#done) return;
    this.startedAt = now();
    beginAct(this.#job, this.#reader.doing);
    this.#done = runSteps(this.#job, this.#queue);
  }
}
