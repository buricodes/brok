import { overviewSchema, type Routine } from '@shared/routines.ts';
import type { Bot } from '@shared/window.ts';
import { contextMenus, type MaybeItem } from '@/components/contextMenu/ContextMenus.ts';
import type { Point } from '@/components/contextMenu/place.ts';
import type { SideTab } from '@/features/side/index.ts';
import { callBrok } from '@/lib/api.ts';
import { changeLook, deleteBot, hideBot, showBotAgain } from '../actions/bots.tsx';
import { openChat } from '../actions/chat.ts';
import { showPlace } from '../actions/places.ts';
import { note, noteProblem } from '../state/note.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { team } from '../state/team.ts';
import { arrangingItems } from './arrangingMenu.ts';
import { newConversation } from './chatMenus.ts';
import { deletes, sendAndSay, type Menu } from './entries.tsx';

const MOST_ROUTINES = 12;

const openBeside = (bot: Bot, tab: SideTab) => async () => {
  await openChat(bot.id);
  sidePanel.open(tab);
};

async function runRoutine(bot: Bot, point: Point) {
  const { routines } = await callBrok('overview', {}, overviewSchema);
  const own = routines.filter(({ agentId }) => agentId === bot.id);
  const start = ({ automationId, name }: Routine) =>
    sendAndSay('routine-run', { id: automationId }, `${name} started`);
  const [only] = own;
  if (!only) return note(`${bot.name} has no routines yet`);
  if (own.length === 1) return start(only)();
  contextMenus.open({
    ...point,
    title: 'Run which routine?',
    items: own
      .slice(0, MOST_ROUTINES)
      .map(routine => ({ label: routine.name, icon: 'play', run: start(routine) })),
    onError: noteProblem,
  });
}

const roomMenu = (room: Bot): Menu => ({
  title: room.name,
  items: [
    { label: 'Open the room', icon: 'chat', run: () => openChat(room.id) },
    { label: 'About', icon: 'info', run: openBeside(room, 'info') },
    ...arrangingItems(room),
    newConversation(room.id),
    deletes('Delete room and its chat', () => deleteBot(room)),
  ],
});

function pauseItem(bot: Bot, isBusy: boolean): MaybeItem {
  const { id, name } = bot;
  if (bot.paused)
    return {
      label: 'Resume',
      icon: 'play',
      run: sendAndSay('bot-pause', { id, paused: false }, `${name} is back on`),
    };
  const run = sendAndSay('bot-pause', { id, paused: true }, `${name} is paused`);
  return { label: 'Pause', icon: 'pause', risky: isBusy, run };
}

const hideItem = (bot: Bot): MaybeItem =>
  bot.hidden
    ? { label: 'Show in the list again', icon: 'hide', run: () => showBotAgain(bot.id) }
    : { label: 'Hide', icon: 'hide', run: () => hideBot(bot) };

function titleOf(bot: Bot, isBusy: boolean) {
  if (isBusy) return `${bot.name} is working`;
  return bot.paused ? `${bot.name} is paused` : bot.name;
}

export function botMenu(bot: Bot, point: Point): Menu {
  if (bot.room) return roomMenu(bot);
  const { id, name } = bot;
  const isBusy = team.isWorking(id);
  const isMain = id === team.mainBot;
  const job: MaybeItem = isBusy
    ? {
        ...{ label: 'Stop the job', icon: 'stop', risky: true },
        run: sendAndSay('interrupt', { agentId: id }, 'Stopped'),
      }
    : { label: 'Run a routine now', icon: 'play', run: () => runRoutine(bot, point) };
  return {
    title: titleOf(bot, isBusy),
    items: [
      !bot.avatarUrl && { label: 'Change its look', icon: 'edit', run: () => changeLook(bot) },
      {
        label: isBusy ? 'Watch what it is doing' : 'Open computer',
        icon: 'screen',
        run: openBeside(bot, 'computer'),
      },
      job,
      ...arrangingItems(bot),
      !isMain && pauseItem(bot, isBusy),
      !isMain && hideItem(bot),
      !isMain && {
        label: `Share ${name}`,
        icon: 'open',
        run: () => showPlace('share', { agentId: id }),
      },
      newConversation(id),
      { label: `About ${name}`, icon: 'info', run: openBeside(bot, 'info') },
      !isMain && deletes('Delete Bot and its chat', () => deleteBot(bot)),
    ],
  };
}
