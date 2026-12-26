import type { ZodType } from 'zod';
import {
  messageCardSchema,
  messageRewriteSchema,
  type MessageRewrite,
} from '../../../../../shared/xMessage.ts';
import { changeMessage, findMessage, latestMessage, openMessage } from './card.ts';
import { sendSoon, takeBack } from './sending.ts';
import { messageInTone } from './tones.ts';

const reading =
  <Input>(schema: ZodType<Input>, run: (input: Input) => unknown) =>
  (input: unknown) => {
    const read = schema.safeParse(input);
    if (!read.success) throw new Error('Brok could not read that message. It may be too long.');
    return run(read.data);
  };

async function changeTone(read: MessageRewrite) {
  const message = latestMessage(read);
  const original = message.original ?? message.text;
  changeMessage(read.agentId, read.id, message);
  const text = read.tone ? await messageInTone(read.agentId, original, read.tone) : original;
  const latest = findMessage(read.agentId, read.id).message;
  if (latest.status !== 'edit' || latest.rev !== message.rev || latest.text !== message.text)
    throw new Error('The message changed in the meantime, so it was left as it is.');
  const kept = read.tone ? { tone: read.tone, original } : { tone: undefined, original: undefined };
  changeMessage(read.agentId, read.id, { ...kept, text, rev: message.rev + 1, fault: null });
}

export const OPS = {
  'xm-edit': reading(messageCardSchema, request =>
    changeMessage(request.agentId, request.id, openMessage(request).message),
  ),
  'xm-send': reading(messageCardSchema, request => sendSoon(request.agentId, latestMessage(request))),
  'xm-undo': reading(messageCardSchema, ({ agentId, id }) => takeBack(agentId, id)),
  'xm-tone': reading(messageRewriteSchema, changeTone),
};
