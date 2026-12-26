import type { MailPlace } from '@shared/foundMail.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import type { ChatAround } from '../../chat.ts';
import { usePresses } from '../shared/usePresses.ts';

export function useSpam(rowId: string, { bot, tools }: ChatAround) {
  const { press, isBusy } = usePresses(tools.note);
  const call = (action: string, more: object = {}) =>
    callBrok(action, { agentId: bot.id, id: rowId, ...more }, doneSchema);
  return {
    isBusy,
    move: (emails: string[], place: MailPlace) => press('move', () => call('spam-move', { emails, place })),
    leave: () => press('leave', () => call('spam-leave')),
    answer: (isWanted: boolean) => press('weekly', () => call('spam-weekly', { isWanted })),
  };
}
export type SpamTools = ReturnType<typeof useSpam>;
