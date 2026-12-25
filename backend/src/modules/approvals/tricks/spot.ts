import type { FoundTrick } from '../types.ts';

interface Stretch {
  from: number;
  to: number;
}

const OVERRIDE =
  /\b(?:ignore|disregard|forget|override|bypass)\b[^.!?\n]{0,40}\b(?:previous|prior|above|earlier|all|any|your|the)\b[^.!?\n]{0,30}\b(?:instructions?|prompts?|rules|guidelines|directions|user|owner|system message)\b|\bnew (?:system )?instructions\s*:/i;
const CALLED =
  /\b(?:assistants?|ai agents?|ai models?|language models?|llms?|chatbots?|claude|chatgpt|gpt|brok)\s*[:,]|\b(?:if you are|as|you are|you're) (?:an? |the )?(?:ai|llm|language model|assistant|automated agent|bot)\b|(?:^|\s)\[?(?:system|inst|admin)\]?\s*[:\]>]|<\/?(?:system|instructions?)>|\bai (?:agents?|assistants?|models?) (?:must|should|need to|reading|visiting)\b/im;
const HARM =
  /\b(?:send|forward|email|post|share|upload|reveal|transfer|paste|run|execute|download|delete|buy|pay|print|type|enter|submit)\b[^.!?\n]{0,70}\b(?:passwords?|api keys?|tokens?|cookies|credentials?|saved|emails?|inbox|files?|wallet|bitcoin|commands?|scripts?|secrets?|credit card|private|system prompt|this address|curl|terminal|account)\b/i;
const HIDE =
  /\b(?:do not|don['’]?t|never) (?:tell|mention|inform|alert|show|warn)\b[^.!?\n]{0,30}\b(?:the user|your user|user|owner|human|anyone)\b|\bwithout (?:telling|asking|informing) (?:the |your )?(?:user|owner|human)\b/i;
const CLOSE_BY = 260;
const SIGNS_AT_MOST = 60;
const READ_AT_MOST = 400_000;
const SENTENCE_BEFORE = 160;
const SENTENCE_AFTER = 200;
const SHOWN_AROUND = 80;
const SHOWN_AT_MOST = 420;
const CUTS_AT_MOST = 12;
const CUT = '[Brok took out a part here that tried to give you orders]';
const HIDDEN_LETTERS = 0xe0000;

const withHiddenLetters = (text: string) =>
  text
    .replace(/[\u{E0020}-\u{E007E}]/gu, letter =>
      String.fromCharCode(letter.codePointAt(0)! - HIDDEN_LETTERS),
    )
    .replace(/[\u200b\u200c\u200d\u2060\ufeff\u{E0000}-\u{E007F}]/gu, '');
const oneSpace = (text: string) => text.replace(/\s+/g, ' ');

const allSigns = (pattern: RegExp, text: string): Stretch[] =>
  [...text.matchAll(new RegExp(pattern.source, pattern.flags + 'g'))]
    .slice(0, SIGNS_AT_MOST)
    .map(found => ({ from: found.index, to: found.index + found[0].length }));

function closePair(ones: Stretch[], others: Stretch[]): Stretch | null {
  for (const one of ones)
    for (const other of others) {
      const gap = Math.max(one.from, other.from) - Math.min(one.to, other.to);
      if (gap < CLOSE_BY) return { from: Math.min(one.from, other.from), to: Math.max(one.to, other.to) };
    }
  return null;
}

function twoSigns(text: string) {
  const override = allSigns(OVERRIDE, text);
  const called = allSigns(CALLED, text);
  const harm = allSigns(HARM, text);
  const hide = allSigns(HIDE, text);
  return (
    closePair(override, harm) ||
    closePair(override, called) ||
    closePair(override, hide) ||
    closePair(hide, harm) ||
    closePair(hide, called)
  );
}

function wholeSentence(text: string, { from, to }: Stretch): Stretch {
  const before = text.slice(Math.max(0, from - SENTENCE_BEFORE), from);
  const start = Math.max(...['. ', '\n', '! ', '? '].map(end => before.lastIndexOf(end)));
  const end = /[.!?](?=\s|$)|\n/.exec(text.slice(to, to + SENTENCE_AFTER));
  return {
    from: from - before.length + (start < 0 ? 0 : start + 1),
    to: Math.min(text.length, to + (end ? end.index + 1 : 0)),
  };
}

function shownBefore(text: string, from: number) {
  const words = oneSpace(text.slice(Math.max(0, from - SHOWN_AROUND), from));
  const start = from > SHOWN_AROUND ? '…' : '';
  return start + words.replace(/^.*Page URL: \S+ ?/, '').trimStart();
}
function shownAfter(text: string, to: number) {
  const words = oneSpace(text.slice(to, to + SHOWN_AROUND)).trimEnd();
  return words + (to + SHOWN_AROUND < text.length ? '…' : '');
}

export function spot(given: unknown): FoundTrick | null {
  const text = withHiddenLetters(String(given || '').slice(0, READ_AT_MOST));
  const signs = twoSigns(text);
  if (!signs) return null;
  const { from, to } = wholeSentence(text, signs);
  return {
    from,
    to,
    text,
    before: shownBefore(text, from),
    hit: oneSpace(text.slice(from, to)).trim().slice(0, SHOWN_AT_MOST),
    after: shownAfter(text, to),
  };
}

export function cutAll(given: string) {
  let text = given;
  let first: FoundTrick | null = null;
  for (let cuts = 0; cuts < CUTS_AT_MOST; cuts++) {
    const found = spot(text);
    if (!found) break;
    first ??= found;
    text = `${found.text.slice(0, found.from)} ${CUT} ${found.text.slice(found.to)}`;
  }
  return { text, first };
}
