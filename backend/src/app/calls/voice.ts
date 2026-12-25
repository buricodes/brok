import { handle } from '../../lib/rpc.ts';
import { now } from '../../lib/store.ts';
import { Listening, Speaking } from '../../modules/voice/index.ts';

interface Recording {
  audio?: string | Uint8Array;
  mimeType?: string;
  language?: string;
}
interface Spoken {
  text: string;
  voiceId?: string;
}

handle('AiService/TranscribeAudio', async ({ audio, mimeType, language }: Recording) => {
  const startedAt = now();
  const sound = typeof audio === 'string' ? Buffer.from(audio, 'base64') : Buffer.from(audio || []);
  const text = await Listening.transcribeFile(sound, mimeType, language);
  return { text, transcriptionTimeMs: BigInt(now() - startedAt) };
});
handle('AiService/TextToSpeech', async ({ text, voiceId }: Spoken) => {
  const startedAt = now();
  const speech = await Speaking.read(text.trim(), voiceId);
  return { ...speech, synthesisTimeMs: BigInt(now() - startedAt) };
});
