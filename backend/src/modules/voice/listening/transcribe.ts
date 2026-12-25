import * as Deepgram from '../deepgram.ts';
import * as Whisper from './whisper.ts';

const SHORTEST_BYTES = 3200;

export const available = () => Deepgram.enabled() || Whisper.installed();

export async function transcribePcm(sound: Buffer, language?: string, rate?: number) {
  if (!available() || sound.length < SHORTEST_BYTES) return '';
  if (Deepgram.enabled())
    return Deepgram.transcribe(Whisper.wav(sound, rate), 'audio/wav', language).catch(() => '');
  return Whisper.writeDownSound(sound, language, rate);
}

export async function transcribeFile(content: Buffer<ArrayBuffer>, mimeType?: string, language?: string) {
  if (!available())
    throw new Error(
      'Brok hears you, but needs a Deepgram key to write it down. Add one in Settings, Accounts and keys.',
    );
  if (Deepgram.enabled()) return Deepgram.transcribe(content, mimeType, language);
  return Whisper.writeDownFile(content, mimeType, language);
}
