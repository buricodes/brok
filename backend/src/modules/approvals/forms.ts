import { rid } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import * as Attention from './attention.ts';
import { answerForBot, outcomesOf, tidyField } from './formFields.ts';
import { nameOf } from './repository.ts';
import type { FormAsk, FormField, FormValues } from './types.ts';
import type { Row } from '../../types/data.ts';

interface FormListener {
  onValues?: (values: FormValues) => void;
}
interface Waiting extends FormListener {
  row: Row;
  fields: FormField[];
  resolve: (answer: string) => void;
}

const LONGEST_BUTTON = 60;
const waiting = new Map<string, Waiting>();

export function ask(
  agentId: string,
  { title, instruction, fields = [], picture, button }: FormAsk,
  { onValues }: FormListener = {},
): Promise<string> {
  waiting.get(agentId)?.resolve('(form superseded by a new one)');
  const formRequest = {
    title: String(title || 'Details'),
    ...(instruction ? { instruction: String(instruction) } : {}),
    ...(picture ? { picture: String(picture) } : {}),
    ...(button ? { button: String(button).slice(0, LONGEST_BUTTON) } : {}),
    fields: (Array.isArray(fields) ? fields : []).map(tidyField),
  };
  const row = Transcript.append(agentId, {
    id: rid('form_'),
    kind: 'send-message',
    message: { type: 'user-form', formRequest },
  });
  Attention.addPending({
    id: row.entryId,
    botId: agentId,
    botName: nameOf(agentId),
    kind: 'form',
    summary: formRequest.title,
  });
  return new Promise(resolve => {
    const finish = (answer: string) => {
      waiting.delete(agentId);
      Attention.removePending(row.entryId);
      resolve(answer);
    };
    waiting.set(agentId, { row, fields: formRequest.fields, onValues, resolve: finish });
  });
}

export const isWaiting = (agentId: string) => waiting.has(agentId);

function openForm(agentId: string, entryId: string) {
  const form = waiting.get(agentId);
  return form && (!entryId || entryId === form.row.entryId) ? form : null;
}

export function submit(agentId: string, entryId: string, values: FormValues = {}) {
  const form = openForm(agentId, entryId);
  if (!form) return false;
  Transcript.update(agentId, form.row, {
    formResolution: 'submitted',
    formFieldOutcomes: outcomesOf(form.fields, values),
  });
  form.onValues?.(values);
  form.resolve(answerForBot(form.fields, values));
  return true;
}

export function dismiss(agentId: string, entryId: string, mode = 'dismissed') {
  const form = openForm(agentId, entryId);
  if (!form) return false;
  const isEscalated = mode === 'escalated';
  Transcript.update(agentId, form.row, { formResolution: isEscalated ? 'escalated' : 'dismissed' });
  form.resolve(isEscalated ? '(the user asked to fill this themselves)' : '(the user dismissed the form)');
  return true;
}

export function cancel(agentId: string) {
  const form = waiting.get(agentId);
  if (!form) return;
  Transcript.update(agentId, form.row, { formResolution: 'stale' });
  form.resolve('(the form is no longer needed)');
}
