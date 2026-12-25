import { call } from '../../../lib/rpc.ts';
import { db } from '../../../lib/store.ts';
import { DictationLanguage, Polish, Vocabulary } from '../../../modules/voice/index.ts';
import type { SpokenAudio } from '../../../modules/voice/types.ts';
import type { ForBot } from '../../calls/service.ts';

export const VOICE = {
  'dictate-polish': ({ agentId, text, before }: ForBot & { text: string; before?: string }) =>
    Polish.polish({
      text,
      app: 'Brok',
      title: `Chat with ${db.agents[agentId]?.name || 'a Bot'}`,
      before,
      agentId,
    }),
  'dictate-language': ({ said }: { said?: unknown }) => DictationLanguage.hear({ said }),
  'dictate-learn': ({ heard, sent }: { heard?: unknown; sent?: unknown }) => ({
    learned: Vocabulary.learn(heard, sent),
  }),
  transcribe: ({ audio, mime }: { audio?: string; mime?: string }) =>
    call('AiService/TranscribeAudio', {
      audio: Buffer.from(audio || '', 'base64'),
      mimeType: mime || 'audio/webm',
      language: '',
    }),
  speak: async ({ text, voiceId }: { text?: unknown; voiceId?: string }) => {
    const speech = (await call('AiService/TextToSpeech', {
      text: String(text || ''),
      voiceId: voiceId || '',
    })) as SpokenAudio;
    return {
      mime: speech.mimeType || 'audio/mpeg',
      audio: Buffer.from(speech.audio || []).toString('base64'),
    };
  },
};
