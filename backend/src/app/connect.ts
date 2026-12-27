import { db, now, rid, save } from '../lib/store.ts';
import * as Transcript from '../lib/transcript.ts';
import { Attention, Reminders } from '../modules/approvals/index.ts';
import * as Backup from '../modules/backup/index.ts';
import type { NewBot } from '../modules/bots/types.ts';
import * as MailCards from '../modules/email/index.ts';
import * as Engine from '../modules/engine/index.ts';
import { Rooms, Roster, Teams } from '../modules/bots/index.ts';
import * as Subagents from '../modules/engine/subagents.ts';
import * as Gateway from '../modules/gateway/index.ts';
import * as Folders from '../modules/folders/index.ts';
import * as GoogleFiles from '../modules/google/index.ts';
import * as Meetings from '../modules/meetings/index.ts';
import * as MacControl from '../modules/mac/index.ts';
import * as Routines from '../modules/routines/index.ts';
import * as Pulls from '../modules/pulls/index.ts';
import * as Jobs from '../modules/tasks/index.ts';
import * as Mcp from '../modules/tools/index.ts';
import * as Watches from '../modules/watches/index.ts';
import * as Updates from '../modules/updates/index.ts';
import * as XPosts from '../modules/x/index.ts';
import type { Agent } from '../types/data.ts';
import { hire } from './calls/bots.ts';
import { callService } from './calls/service.ts';

const JOINED = 1;
const CHANGED = 2;
const SHAPES = ['pebble', 'cloud', 'teardrop'];
const COLOURS = ['blue', 'green', 'orange', 'red', 'purple', 'pink'];

interface BotWish {
  name?: string;
  purpose?: string;
  instructions?: string;
  color?: string;
  shape?: string;
}

const oneOf = (list: string[], wish?: string) =>
  wish && list.includes(wish) ? wish : list[Math.floor(Math.random() * list.length)];
const announce = (bot: Agent) => {
  Transcript.emitRoster(bot.id, JOINED, Roster.describe(bot));
  return bot;
};

function hireFor({ name, purpose, instructions, color, shape }: BotWish) {
  return hire({
    name,
    purpose,
    title: purpose,
    description: instructions,
    avatarShape: oneOf(SHAPES, shape),
    avatarColor: oneOf(COLOURS, color),
    kickstartRequested: true,
  });
}
function changeBot(id: string, { name, purpose, instructions, shape, color }: BotWish) {
  const bot = db.agents[id];
  if (!bot) return;
  if (name) bot.name = String(name).slice(0, 40);
  if (purpose) bot.purpose = bot.title = String(purpose).slice(0, 120);
  if (instructions) bot.description = String(instructions).slice(0, 4000);
  if (shape) bot.avatarShape = shape;
  if (color) bot.faceColor = color;
  bot.updatedAtMs = now();
  save();
  Transcript.emitRoster(id, CHANGED, Roster.describe(bot));
}
function passToBot(to: string, text: string, from: string) {
  const sender = db.agents[from];
  if (sender && db.agents[to]) Subagents.track(from, to, text);
  Transcript.append(to, {
    kind: 'message',
    role: 'user',
    content: text,
    fromAgent: { id: from, name: sender?.name ?? 'Bot' },
    toAgent: { id: to },
  });
  Engine.sendUserMessage(
    to,
    `[Task from your fellow Bot “${sender?.name}” (id ${from}). Do it, and when you have the result or finish, report back to “${sender?.name}” with mcp__brok__message_bot so they can tell the user. Always report back on completion, even a one-line "done".]\n\n${text}`,
  );
}

function showAgain(id: string) {
  const bot = db.agents[id];
  if (!bot?.hidden) return;
  bot.hidden = false;
  save();
  Transcript.emitRoster(id, CHANGED);
}

function connectTasks() {
  Jobs.wire({
    busy: id => Engine.runningIds().includes(id) || Transcript.isLive(id),
    stop: id => Engine.interrupt(id),
    start: (id, text, prompt) => {
      Transcript.append(id, {
        id: rid('m_'),
        kind: 'message',
        role: 'user',
        content: text,
        timestampMs: now(),
      });
      Engine.sendUserMessage(id, prompt);
    },
    say: (id, text) => callService('SendUserMessage', { agentId: id, text, messageId: rid('m_') }),
    answer: (id, entryId, value) => callService('RespondWidget', { agentId: id, entryId, value }),
  });
}

function whoIsBusy() {
  const bots = Engine.runningIds().flatMap(id => db.agents[id]?.name ?? []);
  return Meetings.liveNews() ? [...bots, 'your meeting'] : bots;
}

export function connectModules() {
  connectTasks();
  Updates.useBusy(whoIsBusy);
  MacControl.onUnheard(text => Engine.sendUserMessage(db.settings.mainAgentId!, text));
  Routines.startScheduler(Engine.runFresh, Engine.noteRoutine);
  Watches.begin(Engine.runFresh, Engine.noteRoutine);
  MailCards.setTell(Engine.tellQuietly);
  MailCards.setWeeklyLook({
    isOn: id => Routines.forAgent(id).some(({ name }) => name === MailCards.WEEKLY_LOOK.name),
    start: id => Routines.create(id, MailCards.WEEKLY_LOOK),
  });
  XPosts.setTell(Engine.tellQuietly);
  Pulls.setTell(Engine.tellQuietly);
  Folders.setTell(Engine.tellQuietly);
  GoogleFiles.setTell(Engine.tellQuietly);
  Reminders.use(Engine);
  Attention.onNeed(showAgain);
  Gateway.start(Engine, Rooms);
  Teams.wire(
    (fields: NewBot) => announce(Roster.createBot(fields)),
    (fields: NewBot) => announce(Rooms.create(fields, Roster.createBot)),
  );
  Rooms.wire(Engine.runFresh);
  Backup.startAuto();
  Mcp.setHooks({ createBot: hireFor, updateBot: changeBot, sendToBot: passToBot });
  Transcript.onLive((agentId, isRunning) => {
    if (!isRunning) Subagents.clearChild(agentId);
  });
}
