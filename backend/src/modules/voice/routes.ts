import type { ServerResponse } from 'node:http';
import { pipeline } from 'node:stream';
import * as Config from '../../config/config.ts';
import * as Deepgram from './deepgram.ts';
import * as Polish from './polish.ts';
import * as DictationLanguage from './dictationLanguage.ts';
import * as Listening from './listening.ts';
import * as Speaking from './speaking.ts';
import * as TalkVoice from './talkVoice.ts';
import * as VoiceFaces from './voiceFaces.ts';
import { ANSWERED, OK, Refusal, sendPicture } from '../../lib/reply.ts';
import type { Command, Dictation, Foreign } from './types.ts';

interface Posted<Input> {
  input: Input;
}
interface Speech {
  input: { text?: unknown; voice?: string; isTalk?: boolean };
  res: ServerResponse;
}
interface PictureRequest {
  query: URLSearchParams;
  res: ServerResponse;
}

async function speak({ input, res }: Speech) {
  if (!Deepgram.enabled()) throw new Refusal('Voice is off: add a Deepgram API key in Brok setup.', 403);
  const text = await Speaking.spoken(input.text);
  if (!text) throw new Refusal('Nothing to say');
  const sound = await Deepgram.speakStream(
    text,
    input.voice || (input.isTalk ? TalkVoice.talkVoice() : undefined),
  );
  res.writeHead(200, { 'content-type': `audio/l16; rate=${Deepgram.RATE}`, 'cache-control': 'no-store' });
  pipeline(sound, res, () => undefined);
  return ANSWERED;
}

export const open = {
  '/brok/voice-face': async ({ query, res }: PictureRequest) =>
    sendPicture(res, await VoiceFaces.face(query.get('id')), { type: 'image/jpeg', missing: 'no-store' }),
  '/brok/stt-token': () => ({
    live: Deepgram.enabled(),
    able: Listening.available(),
    relaxed: Polish.savedStyles().messages === 'very casual',
  }),
};

export const posts = {
  '/brok/speak': speak,
  '/brok/speak-warm': () => {
    Deepgram.warm();
    return OK;
  },
  '/brok/voice-check': ({ input }: Posted<{ key?: string }>) =>
    Deepgram.check(input.key || Config.get().deepgramKey),
  '/brok/polish': ({ input }: Posted<Dictation>) => Polish.polish(input).catch(() => ({ text: null })),
  '/brok/command': ({ input }: Posted<Command>) => Polish.command(input).catch(() => ({ text: null })),
  '/brok/translate': ({ input }: Posted<{ items?: Foreign[] }>) =>
    Polish.translate(input).catch(() => ({ items: [] })),
  '/brok/dictation-language': ({
    input,
  }: Posted<{ pick?: unknown; said?: unknown; translating?: unknown }>) =>
    'pick' in input ? DictationLanguage.pick(input.pick) : DictationLanguage.hear(input),
};
