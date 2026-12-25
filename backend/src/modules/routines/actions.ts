import { quickJson } from '../engine/judge.ts';
import * as Email from '../email/index.ts';
import * as Conditions from './conditions.ts';
import { create, remove, update } from './editing.ts';
import { holdMove } from './holds/holdMove.ts';
import { look } from './look.ts';
import { botNamed, botNames, botWith, routineWith } from './repository.ts';
import { tryWhen } from './trying.ts';
import type { Condition } from './types.ts';

const LONGEST_DESCRIPTION = 500;
const LONGEST_JOB_READ = 200;
const LONGEST_JOB = 300;
const LONGEST_NAME = 60;
const READING_TIME = 30_000;

interface Asked {
  id?: string;
}
interface TryAsked {
  when?: unknown;
  account?: string;
}
interface MakeAsked {
  agentId?: string;
  name?: string;
  does?: string;
  when?: unknown;
  account?: string;
}
type Read = Condition & { ok?: boolean; does?: string; bot?: string };

function askedRoutine({ id }: Asked) {
  const routine = routineWith(String(id || ''));
  if (!routine) throw new Error('That routine is not there any more.');
  return routine;
}
const oneLine = (text: unknown, most: number) =>
  String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, most);
const addresses = () => Email.accounts().map(account => account.address);

async function tryCondition({ when, account }: TryAsked) {
  const accounts = addresses();
  if (!accounts.length) return { accounts, list: [], when: null, knows: false };
  const chosen = accounts.find(address => address === account);
  return { accounts, ...(await tryWhen({ when, account: chosen })) };
}

const readingWords = (
  text: string,
) => `A user describes a routine that starts when an email arrives. Turn it into fields. Answer only with JSON:
{"ok":true,"from":[],"known":false,"file":false,"about":[],"does":"","bot":""}
from: email addresses, domains, or names of senders. known: true when they say people they know or have written to. file: true only when an attachment is needed. about: words that must be in the subject or text, any one of them is enough, include close synonyms, at most 6, none when any subject is fine. does: what the Bot should do with the email, in third person with a small first letter and no full stop, as in "saves the file and tells me the amount". bot: one of ${JSON.stringify(botNames())} only when they name it. ok: false when the text is not about emails at all.
Their words: ${JSON.stringify(text)}`;

async function readWords({ text: given }: { text?: string }) {
  const text = oneLine(given, LONGEST_DESCRIPTION);
  if (!text) throw new Error('Say when it should start.');
  const read: Read | null = await quickJson(readingWords(text), READING_TIME);
  if (!read) throw new Error('Brok could not read that just now. Click the pink words instead.');
  if (read.ok === false)
    throw new Error(
      'That does not sound like something that starts with an email. Try “when an invoice comes in from the landlord”.',
    );
  return {
    when: Conditions.clean(read),
    does: oneLine(read.does, LONGEST_JOB_READ),
    bot: botNamed(read.bot)?.id || '',
  };
}

function nameFor(when: Condition | null) {
  if (when?.about) return `Emails about ${when.about[0]}`;
  if (when?.from) return `Emails from ${when.from[0]}`;
  return when?.file ? 'Emails with a file' : 'New emails';
}

function makeForEmail(asked: MakeAsked) {
  const bot = botWith(String(asked.agentId || ''));
  const does = oneLine(asked.does, LONGEST_JOB);
  const when = Conditions.clean(asked.when);
  if (!bot) throw new Error('No such Bot');
  if (!does) throw new Error('Say what the Bot should do.');
  const account = addresses().find(address => address === asked.account);
  const { id, name } = create(bot.id, {
    name: oneLine(asked.name, LONGEST_NAME) || nameFor(when),
    schedule: account ? `@email ${account}` : '@email',
    when,
    prompt: `For each new email listed above, do this. The user described it as: ${bot.name} ${does}.\nOpen the email with open_email when you need all of it. If you write a reply, use draft_email so the user can check it, never send anything yourself. Tell the user the result with notify_user in one or two plain sentences.`,
  });
  return { id, name };
}

export const OPS = {
  'routine-hold': (asked: Asked & { do?: string }) =>
    holdMove(askedRoutine(asked).id, String(asked.do || '')),
  'routine-try': tryCondition,
  'routine-when': (asked: Asked & { when?: unknown }) =>
    look(update(askedRoutine(asked).id, { when: asked.when || {} })),
  'routine-words': readWords,
  'routine-make': makeForEmail,
  'routine-remove': (asked: Asked) => {
    remove(askedRoutine(asked).id);
    return { ok: true };
  },
};
