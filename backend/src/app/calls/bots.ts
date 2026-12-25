import { db, now, save } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { NewBot } from '../../modules/bots/types.ts';
import * as BotComputer from '../../modules/computers/index.ts';
import * as Engine from '../../modules/engine/index.ts';
import * as Signins from '../../modules/logins/index.ts';
import { Rooms, Roster } from '../../modules/bots/index.ts';
import type { Agent } from '../../types/data.ts';
import { onCall } from './service.ts';
import type { ForBot } from './service.ts';

const INTRODUCES_ITSELF_AFTER_MS = 300;
const JOINED = 1;
const MEMBERS_CHANGED = 5;

interface HiredBot extends NewBot {
  kickstartRequested?: boolean;
  introductionSuppressed?: boolean;
}
type Shown = 'name' | 'description' | 'title' | 'avatarShape' | 'avatarColor' | 'publicDescription';
interface BotChange extends Partial<Record<Shown, string>> {
  id: string;
  partialUpdate?: boolean;
  avatarChange?: { case: 'avatarDataUrl' | 'clearAvatar'; value?: string };
}
const SHOWN: Shown[] = ['name', 'description', 'title', 'avatarShape', 'avatarColor', 'publicDescription'];

export function hire(request: HiredBot): Agent {
  const bot = Roster.createBot(request);
  Transcript.emitRoster(bot.id, JOINED, Roster.describe(bot));
  if (request.kickstartRequested && !request.introductionSuppressed)
    setTimeout(() => Engine.kickstart(bot.id), INTRODUCES_ITSELF_AFTER_MS);
  return bot;
}

const described = ({ agentId }: ForBot) => {
  const bot = db.agents[agentId];
  return { agent: bot ? Roster.describe(bot) : undefined };
};
function setPicture(bot: Agent, url: string) {
  bot.avatarUrl = url;
  bot.avatarVersion = (bot.avatarVersion ?? 1) + 1;
}

onCall('ListAgents', () => {
  Roster.ensureMainBot();
  return { agents: Object.values(db.agents).map(Roster.describe) };
});
onCall('ListTeamAgents', () => ({}));
onCall('EnsureDefaultMainAgent', () => {
  const { id, isNew } = Roster.ensureMainBot();
  return { agentId: id, outcome: isNew ? 1 : 3 };
});
onCall('CreateAgent', (request: HiredBot) => ({ agent: Roster.describe(hire(request)), harness: 2 }));
onCall('CreateTemporalAgent', (request: HiredBot) => ({ agent: Roster.describe(hire(request)) }));
onCall('UpdateAgent', (change: BotChange) => {
  const bot = db.agents[change.id];
  if (!bot) return {};
  for (const field of SHOWN) if (change[field]) bot[field] = change[field];
  if (change.avatarChange?.case === 'avatarDataUrl') setPicture(bot, change.avatarChange.value!);
  if (change.avatarChange?.case === 'clearAvatar') setPicture(bot, '');
  bot.updatedAtMs = now();
  save();
  return { agent: Roster.describe(bot) };
});
onCall('DeleteAgent', ({ id }: { id: string }) => {
  if (db.agents[id]?.kind !== 2) BotComputer.forgetBot(id).catch(() => {});
  Signins.forgetBot(id);
  delete db.agents[id];
  if (db.settings.mainAgentId === id) delete db.settings.mainAgentId;
  save();
  return {};
});
onCall('ListDeletedAgentIds', () => ({}));

onCall('CreateRoom', (request: NewBot & { memberAgentIds?: string[] }) => {
  const room = Rooms.create(request, Roster.createBot);
  Transcript.emitRoster(room.id, JOINED, Roster.describe(room));
  return { agent: Roster.describe(room) };
});
onCall('SetRoomMembers', ({ agentId, memberAgentIds }: ForBot & { memberAgentIds: string[] }) => {
  const room = Rooms.setMembers(agentId, memberAgentIds);
  if (!room) return {};
  Transcript.emitRoster(room.id, MEMBERS_CHANGED, Roster.describe(room));
  return { agent: Roster.describe(room) };
});
onCall('AddRoomPeople', described);
onCall('RemoveRoomPeople', described);
