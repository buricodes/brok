import type { App, Apps } from '@shared/apps.ts';
import type { TeamMate } from '@/components/TeamFace.tsx';
import { hintFor } from './appHints.ts';

const MOST_OF_A_KIND = 4;
const ASKED = /(?:^|\s)@([\p{L}\p{N}](?:[\p{L}\p{N}.-]| (?! ))*)?$/u;

export type Mate = TeamMate & { purpose?: string | null };

export interface AppMention {
  type: 'app';
  id: string;
  name: string;
  kind: string;
  hint: string;
  isSignedIn: boolean;
  isReady: boolean;
  isWaiting: boolean;
  bots: string[];
}
export interface BotMention {
  type: 'bot';
  id: string;
  name: string;
  hint: string;
  bot: Mate;
}
export type Mention = AppMention | BotMention;

export function askedMention(before: string) {
  const asked = ASKED.exec(before);
  return asked ? (asked[1] ?? '').toLowerCase() : null;
}

export const usersOf = ({ id, members }: Mate) => (members ? members.map(member => member.id) : [id]);

function hintOf(app: App, mayUse: boolean, bot: Mate) {
  if (app.wait) return 'Say yes in your browser';
  if (app.fault) return 'That did not work, try again';
  if (app.state !== 'in') return 'Sign in again';
  return mayUse ? hintFor(app.kind) : `Let ${bot.name} use it`;
}

function connectedMention(app: App, bot: Mate): AppMention {
  const mayUse = usersOf(bot).every(id => app.bots.includes(id));
  return {
    ...{ type: 'app', id: app.id, name: app.full, kind: app.kind, bots: app.bots },
    hint: hintOf(app, mayUse, bot),
    isSignedIn: app.state === 'in',
    isReady: app.state === 'in' && mayUse,
    isWaiting: app.wait,
  };
}

export function mentionsFrom(apps: Apps | undefined, team: Mate[], bot: Mate): Mention[] {
  const connected = (apps?.apps ?? []).map(app => connectedMention(app, bot));
  const known = new Set(apps?.apps.map(({ kind }) => kind));
  const offered = (apps?.catalog ?? [])
    .filter(({ id }) => !known.has(id))
    .map(({ id, name }): AppMention => ({
      ...{ type: 'app', id, name, kind: id, bots: [], isSignedIn: false, isReady: false, isWaiting: false },
      hint: apps?.faults[id] ? 'That did not work, try again' : 'Connect',
    }));
  const mates = team
    .filter(mate => mate.id !== bot.id && !mate.members)
    .map((mate): BotMention => ({
      ...{ type: 'bot', id: mate.id, name: mate.name, bot: mate },
      hint: mate.purpose ?? '',
    }));
  return [
    ...connected.sort((one, other) => Number(other.isReady) - Number(one.isReady)),
    ...offered,
    ...mates,
  ];
}

export function findMentions(everything: Mention[], asked: string) {
  const starts = everything.filter(({ name }) => name.toLowerCase().startsWith(asked));
  const inside = everything.filter(({ name }) => name.toLowerCase().includes(` ${asked}`) && asked);
  const found = [...new Set([...starts, ...inside])];
  const of = (type: Mention['type']) => found.filter(each => each.type === type).slice(0, MOST_OF_A_KIND);
  return [...of('app'), ...of('bot')];
}

export const isMentioning = ({ found, asked }: { found: Mention[]; asked: string | null }) =>
  found.length > 0 || (!!asked && !asked.includes(' '));
