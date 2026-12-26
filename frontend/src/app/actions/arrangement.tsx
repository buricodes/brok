import { arrangementSchema, type BotPlace } from '@shared/arrangement.ts';
import type { Bot } from '@shared/window.ts';
import { GroupNameDialog } from '@/features/dialogs/index.ts';
import { callBrok } from '@/lib/api.ts';
import { dialogStore } from '../state/dialog.ts';
import { attempt } from '../state/note.ts';
import { team } from '../state/team.ts';

async function rearrange(action: string, input: object) {
  team.change({ arrangement: await callBrok(action, input, arrangementSchema) });
}

export const placeBot = (botId: string, place: BotPlace) => rearrange('bot-place', { botId, place });
export const foldGroup = (groupId: string, isClosed: boolean) =>
  rearrange('group-fold', { groupId, isClosed });
export const takeGroupApart = (groupId: string) => rearrange('group-apart', { groupId });

function askForName(title: string, name: string, onNamed: (name: string) => Promise<void>) {
  const named = (chosen: string) =>
    void attempt(async () => {
      await onNamed(chosen);
      dialogStore.close();
    });
  dialogStore.open(
    'group',
    <GroupNameDialog title={title} name={name} onNamed={named} onClose={dialogStore.close} />,
  );
}

export const startGroupWith = (bot: Bot) =>
  askForName(`New group with ${bot.name}`, '', name => placeBot(bot.id, { kind: 'new-group', name }));

export const renameGroup = (groupId: string, name: string) =>
  askForName('Rename group', name, chosen => rearrange('group-name', { groupId, name: chosen }));
