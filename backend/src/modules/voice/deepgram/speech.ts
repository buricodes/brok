import type { IncomingMessage } from 'node:http';
import https from 'node:https';
import * as Config from '../../../config/config.ts';
import { wholeSentences } from '../../../../shared/wholeSentences.ts';
import type { SpokenAudio } from '../types.ts';
import { authorization, call, failure, HOST } from './api.ts';
import { connections, warm } from './connection.ts';
import { chosenVoice } from './voices.ts';

export const RATE = 24000;
const MOST_CHARACTERS = 2000;
const USUAL_SPEED = 1.1;
const WARM_AFTER_SENTENCE_MS = 20_000;
const JSON_TYPE = { 'content-type': 'application/json' };

function speakAddress(voiceId: string | undefined, encoding: Record<string, string>) {
  const model = chosenVoice(voiceId);
  const isFlux = model.startsWith('flux-');
  const query = new URLSearchParams({ model, ...encoding });
  if (isFlux) query.set('speed', String(Config.get().deepgramSpeed ?? USUAL_SPEED));
  return `/${isFlux ? 'v2' : 'v1'}/speak?${query}`;
}

const speakBody = (text: string) => JSON.stringify({ text: wholeSentences(String(text), MOST_CHARACTERS) });

export async function speak(text: string, voiceId?: string): Promise<SpokenAudio> {
  const response = await call(speakAddress(voiceId, { encoding: 'mp3' }), {
    method: 'POST',
    headers: JSON_TYPE,
    body: speakBody(text),
  });
  return {
    audio: Buffer.from(await response.arrayBuffer()),
    mimeType: 'audio/mpeg',
    charStartMs: [],
    charEndMs: [],
  };
}

function readFailure(response: IncomingMessage, reject: (error: Error) => void) {
  let text = '';
  response.on('data', piece => {
    text += piece;
  });
  response.on('end', () => reject(failure(response.statusCode, text)));
}

export function speakStream(text: string, voiceId?: string): Promise<IncomingMessage> {
  warm(WARM_AFTER_SENTENCE_MS);
  const body = speakBody(text);
  return new Promise((resolve, reject) => {
    const request = https.request(
      {
        host: HOST,
        path: speakAddress(voiceId, { encoding: 'linear16', sample_rate: String(RATE), container: 'none' }),
        method: 'POST',
        agent: connections,
        headers: { ...authorization(), ...JSON_TYPE, 'content-length': Buffer.byteLength(body) },
      },
      response => (response.statusCode === 200 ? resolve(response) : readFailure(response, reject)),
    );
    request.on('error', reject);
    request.end(body);
  });
}
