import * as Config from '../../config/config.ts';
import { now } from '../../lib/store.ts';
import { LANGUAGES } from '../../../shared/talks.ts';
import { DEFAULT_VOICE, everyVoice } from './deepgram/voices.ts';
import type { SpokenVoice } from './types.ts';

const NAMES = new Intl.DisplayNames(['en'], { type: 'language' });
const SHOWN_MS = 6000;

let changed = { id: 0, text: '' };

const nameOf = (language: string) => NAMES.of(language) ?? language;
const plain = (word: string) => word.trim().toLowerCase();

export const language = () => Config.get().talkLanguage || '';
export const languageName = () => nameOf(language() || 'en');
export const justChanged = () => (now() - changed.id < SHOWN_MS ? changed : null);

function announce(text: string) {
  changed = { id: now(), text };
}

export function languageNamed(wanted: string) {
  const name = plain(wanted);
  return LANGUAGES.find(code => code === name || plain(nameOf(code)) === name);
}

function use({ id, name, language: spoken }: SpokenVoice, isAskedByName: boolean) {
  const before = language() || 'en';
  if (spoken === 'en') Config.set({ deepgramVoice: id, talkVoice: '', talkLanguage: '' });
  else Config.set({ talkVoice: id, talkLanguage: spoken });
  const isNewLanguage = before !== spoken;
  if (!isAskedByName) announce(`${nameOf(spoken)} is on now`);
  else announce(isNewLanguage ? `${name} is on now, in ${nameOf(spoken)}` : `${name} is on now`);
}

function voiceFor(voices: SpokenVoice[], wanted: string) {
  const now = voices.find(({ id }) => id === (Config.get().talkVoice || Config.get().deepgramVoice));
  const speakers = voices.filter(voice => voice.language === wanted);
  return speakers.find(({ tone }) => tone === (now?.tone ?? 'masculine')) ?? speakers[0];
}

export async function changeLanguage(wanted: string) {
  const code = languageNamed(wanted);
  if (!code)
    return `Your voice cannot speak ${wanted}. It speaks ${LANGUAGES.map(nameOf).join(', ')}. Nothing was changed.`;
  if (code === (language() || 'en')) return `You already speak ${nameOf(code)}.`;
  if (code === 'en') {
    Config.set({ talkLanguage: '', talkVoice: '' });
    announce('English is on now');
  } else {
    const voice = voiceFor(await everyVoice(), code);
    if (!voice) return `No ${nameOf(code)} voice could be reached just now. Nothing was changed.`;
    use(voice, false);
  }
  return `From now on you speak ${nameOf(code)} and the user is heard in it too. Carry on in ${nameOf(code)}, exactly where you were, in one short sentence. Do not announce the change, the notch shows it.`;
}

export async function changeVoice(wanted: string) {
  const voices = await everyVoice();
  const named = voices.filter(({ name }) => plain(name) === plain(wanted));
  const voice = named.find(each => each.language === (language() || 'en')) ?? named[0];
  if (!voice) {
    const names = voices.filter(each => each.language === (language() || 'en')).map(({ name }) => name);
    return `There is no voice called ${wanted}. Nothing was changed. In ${languageName()} there are: ${names.join(', ')}.`;
  }
  use(voice, true);
  return `You now speak with the voice ${voice.name}, in ${nameOf(voice.language)}. Carry on in ${nameOf(voice.language)}, exactly where you were, in one short sentence, and introduce yourself by that name only in passing.`;
}

export const talkVoice = () => Config.get().talkVoice || Config.get().deepgramVoice || DEFAULT_VOICE;

export const promptNote = () =>
  `Messages that start with [voice] are spoken to you (your name is often misheard as Brook, Brooke, Broke or Brokes, and other words can be misheard too: go by what they most likely said), and your reply is read out loud. Talk like a person on the phone: one to three short sentences, no lists, no Markdown, no links. Anything long belongs in the chat, not in your voice. ${
    language()
      ? `You are speaking ${languageName()} with the user now: answer [voice] messages in ${languageName()}, whatever language earlier messages used.`
      : 'Answer them in English.'
  }
They hear nothing while you use tools. When you have to look at or read something before you can answer, first say so in a few words ("Let me have a look.") and call the tool in the same message. Then answer with what you found.
When the user wants something found out (places, prices, times, facts, comparisons), start it with look_into and keep talking: it works in the background while you two carry on, so say in a few words that you are on it and ask the next useful thing. Never make them wait in silence for a search. Start several at once when they ask for several things. When they want another language or another voice ("let's speak German", "I want to talk to Cole"), use change_voice. When they ask what you two said earlier, use earlier_talks.`;
