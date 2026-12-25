import type { LiveMeeting, MeetingsHome, SpokenLine } from '@shared/meetings.ts';
import { homeQuery, type LiveKeeper, type LiveNow, type MeetingEvent } from '@/features/meetings/index.ts';
import { recordMeeting } from '@/lib/sound/recordMeeting.ts';
import { Store } from '@/lib/Store.ts';
import { queries } from '../queries.ts';
import { placeStore } from './place.ts';
import { Signal } from './Signal.ts';

const SECONDS_IN_MINUTE = 60;
const isHearing = ({ hears }: LiveMeeting) => !!(hears.mic || hears.call);

class Meetings extends Store<LiveNow> {
  home: MeetingsHome | null = null;
  events = new Signal<MeetingEvent>();
  keeper: LiveKeeper = {
    read: () => this.state,
    subscribe: this.subscribe,
    listen: this.events.listen,
    change: part => {
      const { live, seenAt } = this.state;
      if (live) this.#show({ live: { ...live, ...part }, seenAt: 'secs' in part ? Date.now() : seenAt });
    },
    begin: live => this.#showLive(live, []),
    end: () => this.#showLive(null, []),
  };

  constructor() {
    super({ live: null, lines: [], seenAt: 0 });
  }

  keepHome = (home: MeetingsHome) => {
    this.home = home;
    const { lines } = this.state;
    this.#showLive(home.live ?? null, lines.length ? lines : (home.live?.lines ?? []));
  };

  async loadHome() {
    if (placeStore.is('meeting')) return queries.invalidateQueries({ queryKey: ['meetings'] });
    await queries.fetchQuery(homeQuery(this.keepHome));
  }

  async hear(live: LiveMeeting | null) {
    const { live: before, lines } = this.state;
    if (live && lines.length < live.from) {
      this.#showLive(live, []);
      return this.loadHome();
    }
    this.#showLive(live, live ? [...lines.slice(0, live.from), ...live.lines] : []);
    this.events.tell({ kind: 'news', ended: (!live && before?.id) || '' });
  }

  clock() {
    const { live, seenAt } = this.state;
    if (!live) return '';
    const isRunning = !live.paused && isHearing(live);
    const seconds = live.secs + (isRunning ? (Date.now() - seenAt) / 1000 : 0);
    const rest = String(Math.floor(seconds % SECONDS_IN_MINUTE)).padStart(2, '0');
    return `${Math.floor(seconds / SECONDS_IN_MINUTE)}:${rest}`;
  }

  #showLive(live: LiveMeeting | null, lines: SpokenLine[]) {
    this.#show({ live, lines: live ? lines : [], seenAt: Date.now() });
  }
  #show(change: Partial<LiveNow>) {
    this.set({ ...this.state, ...change });
    recordMeeting(this.state.live, 'window');
  }
}

export const meetings = new Meetings();
