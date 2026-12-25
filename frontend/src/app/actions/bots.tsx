import { z } from 'zod';
import type { Bot } from '@shared/window.ts';
import { lookOf } from '@shared/faces/index.ts';
import { LookDialog, NewBotDialog, NewRoomDialog } from '@/features/dialogs/index.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { chatStore } from '../state/chatStore.ts';
import { dialogStore } from '../state/dialog.ts';
import { attempt, note } from '../state/note.ts';
import { isChatOpen } from '../state/place.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { team } from '../state/team.ts';
import { openChat } from './chat.ts';
import { foldAway, rowInList, slideDown, unfold } from './foldAway.ts';
import { openPlace } from './places.ts';

const pausedSchema = z.object({ text: z.string() });
const closeDialog = dialogStore.close;

const openMade = (botId: string) =>
  void attempt(async () => {
    closeDialog();
    await team.refresh();
    await openChat(botId);
  });

export function makeBot() {
  const openReadyBots = () => {
    closeDialog();
    openPlace('ready');
  };
  dialogStore.open(
    'new-bot',
    <NewBotDialog
      onMade={openMade}
      onProblem={note}
      onReadyBots={openReadyBots}
      onNewRoom={makeRoom}
      onClose={closeDialog}
    />,
  );
}

export function makeRoom() {
  dialogStore.open(
    'new-room',
    <NewRoomDialog
      bots={team.bots}
      mainBot={team.mainBot}
      onMade={openMade}
      onProblem={note}
      onClose={closeDialog}
    />,
  );
}

const namedLook = (bot: Bot) => ({ id: bot.id, name: bot.name, ...lookOf(bot, team.mainBot) });

export function changeLook(bot: Bot) {
  const others = team.bots.filter(other => !other.avatarUrl && other.id !== bot.id);
  const saved = async (name: string) => {
    closeDialog();
    await team.refresh();
    if (sidePanel.openTab === 'info' && chatStore.state.botId === bot.id) sidePanel.open('info');
    note(`${name} has a new look`);
  };
  dialogStore.open(
    'look',
    <LookDialog
      bot={namedLook(bot)}
      others={others.map(namedLook)}
      onSaved={name => void attempt(() => saved(name))}
      onProblem={note}
      onClose={closeDialog}
    />,
  );
}

export async function hideBot(bot: Bot) {
  const row = rowInList(bot.id);
  await slideDown(row);
  try {
    await callBrok('bot-hide', { id: bot.id, hidden: true }, doneSchema);
    team.changeBot(bot.id, { hidden: true });
  } finally {
    unfold(row);
  }
  note(`${bot.name} is hidden. It comes back when it needs you.`);
  if (chatStore.state.botId === bot.id && isChatOpen()) await openChat(team.mainBot);
}

export async function showBotAgain(botId: string) {
  await callBrok('bot-hide', { id: botId, hidden: false }, doneSchema);
  team.changeBot(botId, { hidden: false });
}

export async function pauseBot(bot: Bot) {
  const { text } = await callBrok('bot-pause', { id: bot.id, paused: !bot.paused }, pausedSchema);
  note(text);
  await team.refresh();
}

export async function deleteBot(bot: Bot) {
  if (team.isWorking(bot.id))
    await callBrok('interrupt', { agentId: bot.id }, doneSchema).catch(() => undefined);
  await callBrok('bot-delete', { id: bot.id }, doneSchema);
  if (chatStore.state.botId === bot.id) sidePanel.close();
  await foldAway(rowInList(bot.id));
  note(`${bot.name} is deleted`);
  await team.refresh();
  if (chatStore.state.botId === bot.id) await openChat(team.mainBot);
}
