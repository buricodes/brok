import { cardSchema, moveMailSchema, weeklySpamSchema } from '../../../../shared/foundMail.ts';
import { mailFromSchema, mailToneSchema } from '../../../../shared/mailCard.ts';
import * as Email from '../../../modules/email/index.ts';
import { readInput } from '../input.ts';

export const MAIL = {
  'mail-accounts': () => ({ addresses: Email.accounts().map(({ address }) => address) }),
  async 'mail-tone'(input: unknown) {
    const { tone, ...mail } = readInput(mailToneSchema, input);
    await Email.changeTone(mail, tone);
  },
  'mail-from'(input: unknown) {
    const { from, ...mail } = readInput(mailFromSchema, input);
    Email.changeFrom(mail, from);
  },
  'bills-forward'(input: unknown) {
    const { agentId, id } = readInput(cardSchema, input);
    Email.forwardBills(agentId, id);
  },
  async 'spam-move'(input: unknown) {
    const { agentId, id, emails, place } = readInput(moveMailSchema, input);
    await Email.moveReal(agentId, id, emails, place);
  },
  'spam-leave'(input: unknown) {
    const { agentId, id } = readInput(cardSchema, input);
    Email.leaveSpam(agentId, id);
  },
  'spam-weekly'(input: unknown) {
    const { agentId, id, isWanted } = readInput(weeklySpamSchema, input);
    Email.answerWeekly(agentId, id, isWanted);
  },
};
