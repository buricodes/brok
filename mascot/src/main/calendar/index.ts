import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import { messageOf, writeLog } from '../lib/log.ts';
import { openSettings } from '../lib/openSettings.ts';
import { readAs } from '../lib/read.ts';
import { wait } from '../lib/wait.ts';
import { askMac, macHelper } from '../native/index.ts';
import { askNotes } from '../notes/index.ts';
import { answerJson, readJson } from '../lib/http.ts';

const ASK_TRIES = 120;
const ASK_EVERY_MS = 500;
const PANES = {
  calendar: 'Privacy_Calendars',
  reminders: 'Privacy_Reminders',
  contacts: 'Privacy_Contacts',
  notes: 'Privacy_Automation',
};
type Kind = 'calendar' | 'reminders' | 'contacts';
const KINDS = new Map<unknown, Kind>([
  ['events', 'calendar'],
  ['addEvent', 'calendar'],
  ['reminders', 'reminders'],
  ['addReminder', 'reminders'],
  ['completeReminder', 'reminders'],
  ['contacts', 'contacts'],
]);

const askedSchema = z.object({
  op: z.string().default(''),
  args: z.record(z.string(), z.unknown()).default({}),
});
type Asked = z.output<typeof askedSchema>;

export function kindOf({ op, args }: Asked) {
  if (op === 'calendars') return args.kind === 'reminders' ? 'reminders' : 'calendar';
  return KINDS.get(op);
}

const askAppleApp = (op: string, args: object): unknown =>
  macHelper && JSON.parse(macHelper.call(op, JSON.stringify(args)));

async function accessTo(kind: Kind) {
  let { status } = askMac('access', { kind });
  if (status !== 'notDetermined') return status;
  askMac('request', { kind });
  for (let tried = 0; tried < ASK_TRIES && status === 'notDetermined'; tried++) {
    await wait(ASK_EVERY_MS);
    ({ status } = askMac('access', { kind }));
  }
  return status;
}

const isDenied = (answer: unknown) =>
  typeof answer === 'object' && answer !== null && 'denied' in answer && !!answer.denied;

async function serveNotes(args: object, response: ServerResponse) {
  const answer = await askNotes(args);
  if (!isDenied(answer)) return answerJson(response, answer);
  openSettings(PANES.notes);
  answerJson(response, { denied: 'notes' }, 403);
}

async function answerAsked(asked: Asked, response: ServerResponse) {
  if (asked.op === 'notes') return serveNotes(asked.args, response);
  const kind = kindOf(asked);
  if (!kind) return answerJson(response, { error: 'Unknown operation.' }, 400);
  if (!macHelper)
    return answerJson(response, { error: 'The calendar helper is missing from the notch app.' }, 500);
  const status = await accessTo(kind);
  if (status === 'granted') return answerJson(response, askAppleApp(asked.op, asked.args));
  openSettings(PANES[kind]);
  answerJson(response, { denied: kind, status }, 403);
}

export async function serveAppleApps(_url: URL, request: IncomingMessage, response: ServerResponse) {
  try {
    await answerAsked(readAs(askedSchema, await readJson(request)), response);
  } catch (error) {
    writeLog(`pim failed: ${messageOf(error)}`);
    answerJson(response, { error: messageOf(error) }, 500);
  }
}
