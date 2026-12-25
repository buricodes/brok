import { welcomeSchema } from '@shared/welcome.ts';
import { callBrok } from '@/lib/api.ts';
import type { Recorder } from '@/lib/sound/listen.ts';
import { Store } from '@/lib/Store.ts';
import { NotchTour } from '../tour/NotchTour.ts';
import type { Week, WelcomeState } from './state.ts';
import type { Outside } from './window.ts';

export class Desk extends Store<WelcomeState> {
  now: WelcomeState;
  isOpen = true;
  recorder: Recorder | null = null;
  setupTimer = 0;
  jobsTimer = 0;
  readonly outside: Outside;
  readonly notch = new NotchTour(this);
  #timers: number[] = [];

  constructor(state: WelcomeState, outside: Outside) {
    super(state);
    this.now = state;
    this.outside = outside;
  }

  hold(patch: Partial<WelcomeState>) {
    this.now = { ...this.now, ...patch };
  }

  draw() {
    if (!this.isOpen) return;
    void this.notch.follow();
    this.set(this.now);
  }

  change(patch: Partial<WelcomeState>) {
    this.hold(patch);
    this.draw();
  }

  changeWeek(patch: Partial<Week>) {
    this.change({ week: { ...this.now.week, ...patch } });
  }

  enter() {
    this.change({ entrances: this.now.entrances + 1 });
  }

  isAt(screen: WelcomeState['screen']) {
    return this.isOpen && this.now.screen === screen;
  }

  later(ms: number, work: () => void) {
    this.#timers.push(window.setTimeout(work, ms));
  }

  forgetTimers() {
    this.#timers.forEach(clearTimeout);
    this.#timers = [];
  }

  async look() {
    const answer = await callBrok('welcome', { brain: this.now.brain }, welcomeSchema).catch(() => null);
    if (answer && this.isOpen) this.change({ welcome: answer });
  }

  stop() {
    clearTimeout(this.jobsTimer);
    clearTimeout(this.setupTimer);
    this.recorder?.cancel();
    this.recorder = null;
    this.isOpen = false;
    void this.notch.follow();
    this.forgetTimers();
  }

  leave() {
    this.stop();
    this.hold({ isLeaving: true });
    this.set(this.now);
  }
}
