import * as Config from '../../../config/config.ts';
import * as Handover from '../../engine/handover.ts';
import * as DictationLanguage from '../dictationLanguage.ts';
import * as Vocabulary from '../vocabulary.ts';
import type { Command, Dictation, Polished, Snippets, StyleName } from '../types.ts';
import { ask, tag } from './ask.ts';
import { COMMAND, DICTATE, speakIn, STYLE, TONE } from './prompts.ts';
import { styleFor } from './styles.ts';

const TRANSLATE_MS = 8000;
const POLISH_MS = 6000;
const COMMAND_MS = 25_000;
const COMMAND_TOKENS = 6000;
const RECENT_MESSAGES = 6;
const MESSAGE_LENGTH = 400;
const SHORT_WORDS = 3;
const LONGEST_GROWTH = 1.6;
const GROWTH_ALLOWANCE = 60;
const FILLER = /\b(um+|uh+|er+|erm|hmm+|like|you know|i mean|no wait|actually|scratch that|sorry)\b/i;

interface Prepared {
  raw: string;
  style: StyleName;
  words: string[];
  snippets: Snippets;
}

const simplify = (text: unknown) =>
  String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const isRunaway = (written: string | null, raw: string, snippets: Snippets) =>
  !!written &&
  !Object.keys(snippets).some(trigger => simplify(raw).includes(simplify(trigger))) &&
  written.length > raw.length * LONGEST_GROWTH + GROWTH_ALLOWANCE;

const readDictionary = (agentId?: string) => ({
  words: Vocabulary.terms(agentId),
  snippets: Vocabulary.read().snippets,
});

function conversation(agentId?: string) {
  if (!agentId) return '';
  return Handover.recentMessages(agentId, { files: false })
    .slice(-RECENT_MESSAGES)
    .map(({ from, text }) => `${from === 'User' ? 'Speaker' : 'Bot'}: ${text.slice(0, MESSAGE_LENGTH)}`)
    .join('\n');
}

function snippetFor(raw: string, snippets: Snippets) {
  const said = simplify(raw).replace(/^(insert|paste|add|type)\s+/, '');
  const trigger = Object.keys(snippets).find(name => simplify(name) === said);
  return trigger ? snippets[trigger]! : null;
}

const place = (app: string | undefined, title: string | undefined) =>
  tag('app', app || 'unknown') + tag('window', title);

const wordHints = ({ raw, words }: Prepared) =>
  tag('words', words.join(', ')) + tag('sounds_like', Vocabulary.soundAlikes(raw, words).join('\n'));

const surroundings = ({ agentId, before }: Dictation, raw: string) =>
  tag('conversation', conversation(agentId)) + tag('context', before) + tag('dictation', raw);

const inOtherLanguage = (dictation: Dictation, prepared: Prepared, language: string) =>
  ask(
    speakIn(language),
    place(dictation.app, dictation.title) +
      tag('tone', TONE[prepared.style]) +
      wordHints(prepared) +
      surroundings(dictation, prepared.raw),
    TRANSLATE_MS,
  );

const cleanedUp = (dictation: Dictation, prepared: Prepared) =>
  ask(
    DICTATE,
    place(dictation.app, dictation.title) +
      tag('style', STYLE[prepared.style]) +
      wordHints(prepared) +
      tag('snippets', Object.keys(prepared.snippets).join(', ')) +
      surroundings(dictation, prepared.raw),
    POLISH_MS,
  );

const withCalmCapitals = (text: string, before: unknown, { style, words, snippets }: Prepared) =>
  style === 'very casual'
    ? Vocabulary.relax(text, Object.values(snippets))
    : Vocabulary.calmStart(text, before, words);

const isShortAndClean = (raw: string) => raw.split(/\s+/).length <= SHORT_WORDS && !FILLER.test(raw);

export async function polish(dictation: Dictation): Promise<Polished> {
  const { text, before, ai: mayAsk = true, translateTo, agentId } = dictation;
  const raw = String(text || '').trim();
  if (!raw) return { text: null };
  const prepared = { raw, ...readDictionary(agentId), style: styleFor(dictation) };
  const snippet = snippetFor(raw, prepared.snippets);
  const language = DictationLanguage.current() || translateTo;
  if (snippet && !language) return { text: snippet };
  if (language && Config.apiReady()) return { text: await inOtherLanguage(dictation, prepared, language) };
  if (!mayAsk || !Config.apiReady()) return { text: null };
  if (isShortAndClean(raw)) {
    const calm = withCalmCapitals(raw, before, prepared);
    return { text: calm === raw ? null : calm };
  }
  const written = await cleanedUp(dictation, prepared);
  if (isRunaway(written, raw, prepared.snippets)) return { text: null };
  return { text: written && withCalmCapitals(written, before, prepared) };
}

export async function command({ instruction, selected, app, title, before }: Command): Promise<Polished> {
  const order = String(instruction || '').trim();
  if (!order || !Config.apiReady()) return { text: null };
  const user =
    place(app, title) +
    tag('words', readDictionary().words.join(', ')) +
    tag('context', selected ? '' : before) +
    tag('selected', selected) +
    tag('instruction', order);
  return { text: await ask(COMMAND, user, COMMAND_MS, COMMAND_TOKENS) };
}
