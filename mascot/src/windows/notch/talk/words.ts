import { wholeSentences } from '@shared/wholeSentences.ts';

export const wordsOf = (text: string) => text.trim().split(/\s+/).filter(Boolean);

export const plainText = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const cleanDictation = (text: string) =>
  text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .trimStart();

const PICTURES =
  /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}\u{2300}-\u{23FF}]/gu;
const LONGEST_SPOKEN = 800;

export const forSpeech = (text: string, longest = LONGEST_SPOKEN) =>
  wholeSentences(plainSpeech(text), longest);
const plainSpeech = (text: string) =>
  text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_#>]/g, '')
    .replace(PICTURES, '')
    .replace(/^\s*[-•]\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim();

export const forReading = (text: string) =>
  text
    .replace(/```\w*\n?/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*|__|`/g, '')
    .replace(/^#+\s*/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const LEAST_SENTENCE = 20;
export function lastSentenceEnd(text: string, from: number) {
  const ends = [...text.slice(from).matchAll(/[.!?…]["')\]]?\s|[。！？]/g)];
  const last = ends.at(-1);
  const end = last ? from + last.index + last[0].length : from;
  return end - from >= LEAST_SENTENCE ? end : from;
}

const TRAILING =
  /\b(and|or|but|so|then|because|um|uh|er|like|to|the|a|an|of|with|for|my|your|is|it's)[.?!]?$/i;
const FINISHED_JAPANESE = /.{5}[。！？]$/;
export const isFinishedSentence = (text: string) =>
  FINISHED_JAPANESE.test(text.trim()) ||
  (wordsOf(text).length >= 3 && /[.?!]$/.test(text.trim()) && !TRAILING.test(text.trim()));

const GOODBYE_ELSEWHERE =
  /^(tschüss|auf wiederhören|das war'?s|danke,? das war'?s|adiós|eso es todo|au revoir|c'est tout|arrivederci|è tutto|doei|dat was het|さようなら)[.!? 。]*$/i;
const GOODBYE =
  /^(that'?s all|that is all|that'?s it|bye|goodbye|bye bye|stop|i'?m done|we'?re done|nothing else|no thanks|thanks,? that'?s (all|it))[.!? ]*$/i;
export const isGoodbye = (said: string) =>
  GOODBYE.test(said) || GOODBYE_ELSEWHERE.test(said.replaceAll('’', "'"));

const REFUSES =
  /\b(no|nope|nah|not|don'?t|deny|denied|stop|cancel|never|reject|hold on|nein|nicht|non|nee|niet)\b/i;
const AGREES =
  /\b(yes|yeah|yep|yup|go ahead|allow|approve|approved|do it|confirm|please do|sounds good|affirmative|ja|oui|genau)\b/i;
const MAYBE_AGREES = /\b(sure|okay|ok|fine)\b/i;
const AGREES_ELSEWHERE = /^(sí|sì|はい)(?!\p{L})/iu;
const REFUSES_ELSEWHERE = /^いいえ/;
const LONGEST_ANSWER = 10;

export function answerIn(said: string): 'yes' | 'no' | null {
  const count = wordsOf(said).length;
  const text = said.replace(/’/g, "'");
  if (count > LONGEST_ANSWER) return null;
  if (REFUSES.test(text) || REFUSES_ELSEWHERE.test(text)) return 'no';
  const isYes = AGREES.test(text) || AGREES_ELSEWHERE.test(text) || (count <= 3 && MAYBE_AGREES.test(text));
  return isYes ? 'yes' : null;
}
