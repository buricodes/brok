import * as Config from '../config.mjs';
import * as Deepgram from '../deepgram.mjs';
import * as Polish from '../polish.mjs';
import * as SpeakIn from '../speakin.mjs';
import * as SpeechToText from '../stt.mjs';
import * as TextToSpeech from '../tts.mjs';
import * as VoiceFaces from '../voicefaces.mjs';
import { ANSWERED, OK, Refusal, sendPicture } from './reply.mjs';

async function speak({ input, res }) {
  if (!Deepgram.enabled()) throw new Refusal('Voice is off: add a Deepgram API key in Brok setup.', 403);
  const text = await TextToSpeech.spoken(input.text);
  if (!text) throw new Refusal('Nothing to say');
  const sound = await Deepgram.speakStream(text, input.voice);
  res.writeHead(200, { 'content-type': `audio/l16; rate=${Deepgram.RATE}`, 'cache-control': 'no-store' });
  res.on('close', () => sound.destroy());
  sound.pipe(res);
  return ANSWERED;
}

export const open = {
  '/brok/voice-face': async ({ query, res }) =>
    sendPicture(res, await VoiceFaces.face(query.get('id')), { type: 'image/jpeg', missing: 'no-store' }),
  '/brok/stt-token': () => ({
    live: Deepgram.enabled(),
    able: SpeechToText.available(),
    relaxed: Polish.savedStyles().messages === 'very casual',
  }),
};

export const posts = {
  '/brok/speak': speak,
  '/brok/speak-warm': () => {
    Deepgram.warm();
    return OK;
  },
  '/brok/voice-check': ({ input }) => Deepgram.check(input.key || Config.get().deepgramKey),
  '/brok/polish': ({ input }) => Polish.polish(input).catch(() => ({ text: null })),
  '/brok/command': ({ input }) => Polish.command(input).catch(() => ({ text: null })),
  '/brok/translate': ({ input }) => Polish.translate(input).catch(() => ({ items: [] })),
  '/brok/dictation-language': ({ input }) =>
    'pick' in input ? SpeakIn.pick(input.pick) : SpeakIn.hear(input),
};
