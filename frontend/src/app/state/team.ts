import { windowStateSchema, type Bot, type HandOff, type WindowState } from '@shared/window.ts';
import type { PicturedBot } from '@/components/BotFace.tsx';
import type { ChatBot } from '@/features/chat/index.ts';
import { getFromBrok } from '@/lib/api.ts';
import { Store, without } from '@/lib/Store.ts';

const MOST_FACES = 2;

class Team extends Store<WindowState> {
  constructor() {
    super({
      main: '',
      agents: [],
      arrangement: { pins: [], groups: [] },
      live: [],
      handoffs: {},
      needs: 0,
      unread: 0,
      name: '',
    });
  }

  get mainBot() {
    return this.state.main;
  }
  get bots() {
    return this.state.agents.filter(bot => !bot.room);
  }

  find = (id: string) => this.state.agents.find(bot => bot.id === id);
  nameOf = (id: string) => this.find(id)?.name;
  isWorking = (id: string) => this.state.live.includes(id);

  refresh = async () => this.set(await getFromBrok('/brok/app/state', windowStateSchema));

  change(part: Partial<WindowState>) {
    this.set({ ...this.state, ...part });
  }

  changeBot(id: string, part: Partial<Bot>) {
    this.change({ agents: this.state.agents.map(bot => (bot.id === id ? { ...bot, ...part } : bot)) });
  }

  hearFrom(id: string) {
    const isLatest = latestFirst(this.state.agents)[0]?.id === id;
    if (!isLatest) this.changeBot(id, { last: Date.now() });
  }

  hearWork(id: string, isRunning: boolean, handOff?: HandOff | null) {
    const live = this.state.live.filter(each => each !== id);
    const before = this.state.handoffs;
    const handoffs = handOff ? { ...before, [id]: handOff } : without(before, id);
    this.change({ live: isRunning ? [...live, id] : live, handoffs });
  }
}

export const team = new Team();

export const latestFirst = (bots: Bot[]) =>
  bots.toSorted((one, other) => (other.last ?? 0) - (one.last ?? 0));

export const membersOf = (bot: Bot): PicturedBot[] | null =>
  bot.room
    ? bot.members
        .map(team.find)
        .filter(member => !!member)
        .slice(0, MOST_FACES)
    : null;

export const chatBotOf = (bot: Bot): ChatBot => ({
  id: bot.id,
  name: bot.name,
  purpose: bot.purpose,
  color: bot.color,
  shape: bot.shape,
  avatarUrl: bot.avatarUrl,
  isRoom: bot.room,
  members: membersOf(bot),
  mayPost: !!bot.xOn,
  postName: bot.xMe,
  writesLong: bot.xLong,
});
