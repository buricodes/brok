import { rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import * as Attention from './attention.ts';
import { nameOf } from './repository.ts';
import type { QuestionAsk } from './types.ts';

interface Waiting {
  entryId: string;
  resolve: (answer: string) => void;
}
type GivenOption = NonNullable<QuestionAsk['options']>[number];

const waiting = new Map<string, Waiting>();

function tidyOption(option: GivenOption) {
  if (typeof option === 'string') return { label: option };
  const { label, description } = option;
  return { label, ...(description ? { description } : {}) };
}

export function ask(
  agentId: string,
  { question, options = [], multi_select = false }: QuestionAsk,
): Promise<string> {
  waiting.get(agentId)?.resolve('(question superseded by a new one)');
  const widget = {
    prompt: question,
    options: options.map(tidyOption),
    ...(multi_select ? { multiSelect: true } : {}),
  };
  const { entryId } = Transcript.append(agentId, {
    id: rid('ask_'),
    kind: 'send-message',
    message: { type: 'widget', widget },
  });
  Attention.addPending({
    id: entryId,
    botId: agentId,
    botName: nameOf(agentId),
    kind: 'question',
    summary: question,
  });
  return new Promise(resolve => {
    const finish = (answer: string) => {
      waiting.delete(agentId);
      Attention.removePending(entryId);
      resolve(answer);
    };
    waiting.set(agentId, { entryId, resolve: finish });
  });
}

export const isWaiting = (agentId: string) => waiting.has(agentId);

export function answer(agentId: string, text: string, entryId?: string) {
  const question = waiting.get(agentId);
  if (!question || (entryId && entryId !== question.entryId)) return false;
  question.resolve(text);
  return true;
}

export function cancel(agentId: string) {
  waiting.get(agentId)?.resolve('(the user did not answer)');
}
