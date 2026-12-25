import { now } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { Attention } from '../approvals/index.ts';
import { Control } from '../bots/index.ts';
import * as Inbox from '../inbox/index.ts';
import * as Models from '../models/index.ts';
import { botName } from './repository.ts';
import { fenced, short, where } from './texts.ts';
import { HOUR_MS } from './timing.ts';
import { leaveNote, runBot } from './wiring.ts';
import type { ChangeWords, Verdict, Watch } from './types.ts';

const MOST_AN_HOUR = 6;
const LINE_LENGTH = 140;
const PART_LENGTH = 160;
const SHORT_VALUE = 80;
const MOST_LINES = 5;
const MOST_ADDED = 6;
const MOST_FOR_BOT = 6000;

const shortLines = (lines: string[], most: number) =>
  lines.slice(0, most).map(line => short(line, PART_LENGTH));

function newWords([first, ...others]: string[]): ChangeWords {
  if (!others.length)
    return { line: `New: ${short(first, LINE_LENGTH)}`, to: short(first, PART_LENGTH), from: '' };
  const count = others.length + 1;
  const names = short([first, ...others].slice(0, 3).join(', '), LINE_LENGTH);
  return { line: `${count} new: ${names}`, to: `${count} new`, from: '' };
}

const isShortValue = (text: string) => !text.includes('\n') && text.length < SHORT_VALUE;

export function wordsFor(watch: Watch, { gone, added }: Verdict, text: string): ChangeWords {
  if (watch.cond.is === 'new' && added.length) return newWords(added);
  const before = watch.seen.text;
  if (watch.part && isShortValue(before) && isShortValue(text))
    return {
      line: `${text || 'Nothing'} now, it was ${before || 'empty'}`,
      from: before,
      to: text || 'Nothing there',
    };
  const line = added.length
    ? `Now it says: ${short(added.join(', '), LINE_LENGTH)}`
    : `This is gone: ${short(gone.join(', '), LINE_LENGTH)}`;
  return { line, from: '', to: '', gone: shortLines(gone, MOST_LINES), added: shortLines(added, MOST_LINES) };
}

export const wasToldEnough = ({ told }: Watch) =>
  (told || []).filter(at => at > now() - HOUR_MS).length >= MOST_AN_HOUR;

function whyIdle({ agentId, then }: Watch) {
  if (Control.blocked(agentId)) return `${botName(agentId)} is paused, so it did not look into this.`;
  if (then && !Models.covered(agentId, { routine: true }))
    return `Your plan has run out for now, so ${botName(agentId)} did not look into this.`;
  return '';
}

function changeCard(watch: Watch, words: ChangeWords, added: string[], idle: string) {
  return {
    id: watch.id,
    name: watch.name,
    where: where(watch),
    url: watch.url || '',
    app: watch.app || '',
    kind: watch.kind,
    line: words.line,
    from: words.from || '',
    to: words.to || '',
    gone: words.gone || [],
    added: words.added || (added.length > 1 ? shortLines(added, MOST_ADDED) : []),
    at: now(),
    works: !!watch.then && !idle,
    idle: watch.then ? idle : '',
  };
}

function alertUser({ id, agentId, name, url }: Watch, { line, from, to }: ChangeWords) {
  Inbox.add({
    botId: agentId,
    section: 'heads',
    level: 'attention',
    title: name,
    message: line,
    key: `watch:${id}`,
  });
  if (!Inbox.audible(agentId, { level: 'attention' })) return;
  Attention.pushAlert({
    botId: agentId,
    botName: botName(agentId),
    title: name,
    message: line,
    kind: 'watch',
    level: 'attention',
    from: from || '',
    to: to || '',
    url: url || '',
  });
}

function noteTold(watch: Watch) {
  (watch.told ??= []).push(now());
  watch.told = watch.told.filter(at => at > now() - HOUR_MS);
}

function letBotWork(watch: Watch, line: string, { gone, added }: Verdict) {
  const { agentId, name, url, then } = watch;
  const changes = [...gone.map(text => `- was: ${text}`), ...added.map(text => `- now: ${text}`)];
  const place = `${where(watch)}${url ? `, ${url}` : ''}`;
  const task = [
    `[Brok] Something you watch for the user changed: “${name}” (${place}). They have been told already, with the old and the new value, so do not repeat that and do not use notify_user unless you find something urgent they do not know.`,
    'This run is a fresh session: your earlier chat is not loaded.',
    'What changed, as written there:',
    fenced(changes.join('\n').slice(0, MOST_FOR_BOT) || line),
    `What the user wants you to do now: ${then}`,
    'Then reply in the chat in one to three short sentences with what you found or did.',
  ].join('\n\n');
  runBot(agentId, task, (ok, said) => {
    if (said) leaveNote(watch.agentId, watch.name, said);
  });
}

export function tellChange(watch: Watch, words: ChangeWords, verdict: Verdict) {
  const card = changeCard(watch, words, verdict.added, whyIdle(watch));
  Transcript.append(watch.agentId, { kind: 'send-message', message: { type: 'watch-change', card } });
  alertUser(watch, words);
  noteTold(watch);
  if (card.works) return letBotWork(watch, words.line, verdict);
  leaveNote(
    watch.agentId,
    watch.name,
    `Something you watch changed and the user was told: ${fenced(words.line)}`,
  );
}
