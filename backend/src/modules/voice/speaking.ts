import * as Config from '../../config/config.ts';
import { wholeSentences } from '../../../shared/wholeSentences.ts';
import * as Models from '../models/index.ts';
import * as Deepgram from './deepgram.ts';
import type { SpokenAudio } from './types.ts';

const LONG_TEXT = 500;
const LONG_LIST = 3;
const SUMMARY_INPUT = 6000;
const LONGEST_SUMMARY = 700;
const LONGEST_OPENING = 400;
const NOTABLE_REST = 60;
const SUMMARY_PROMPT = `You turn a chat message into what to say OUT LOUD to the person listening. Give a short spoken summary of what you did or found: 1 to 3 sentences, first person, natural and conversational, in the language the message is written in (British English when that is English). No markdown, no lists, no URLs, no reading things out item by item. If the message has long detail, you may end by noting the full version is in the chat. Reply with only the spoken line.`;

export class NotEntitled extends Error {
  declare connectCode: string;
  constructor() {
    super('Voice is off: add a Deepgram API key in Brok setup.');
    this.connectCode = 'permission_denied';
  }
}

const trimmed = (text: unknown) => String(text || '').trim();

function plain(markdown: unknown) {
  return String(markdown || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, 'a link')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '')
    .replace(/^\s*\d+\.\s+/gm, '')
    .replace(/[*_~>|#]/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([.,!?])/g, '$1')
    .trim();
}

function isLong(text: string) {
  if (text.length > LONG_TEXT) return true;
  const listLines = text.split('\n').filter(line => /^\s*([-*+]|\d+\.)\s+/.test(line));
  return listLines.length >= LONG_LIST || /^#{1,6}\s/m.test(text);
}

async function writtenSummary(text: string) {
  const answer = await Models.complete(`${SUMMARY_PROMPT}\n\n---\n${text.slice(0, SUMMARY_INPUT)}\n---`);
  const line = plain(answer)
    .replace(/^["']|["']$/g, '')
    .trim();
  return wholeSentences(line, LONGEST_SUMMARY);
}

function openingSentences(text: string) {
  const words = plain(text);
  const sentences = words.match(/[^.!?]+[.!?]+/g) || [words];
  const opening = wholeSentences(sentences.slice(0, 2).join(' ').trim(), LONGEST_OPENING);
  return words.length > opening.length + NOTABLE_REST && !Config.get().talkLanguage
    ? opening + ' The full details are in the chat.'
    : opening;
}

async function summarise(text: string) {
  try {
    const summary = await writtenSummary(text);
    if (summary) return summary;
  } catch {}
  return openingSentences(text);
}

export async function spoken(text: unknown) {
  const raw = trimmed(text);
  return plain(isLong(raw) && Config.apiReady() ? await summarise(raw) : raw);
}

export async function speak(text: unknown, voiceId?: string) {
  if (!Deepgram.enabled()) throw new NotEntitled();
  return Deepgram.speak(plain(trimmed(text)), voiceId);
}

export async function read(text: unknown, voiceId?: string): Promise<SpokenAudio> {
  if (!Deepgram.enabled()) throw new NotEntitled();
  const raw = trimmed(text);
  return Deepgram.speak(isLong(raw) && Config.apiReady() ? await summarise(raw) : raw, voiceId);
}
