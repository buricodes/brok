import { z } from 'zod';
import { toBase64 } from '@/lib/sound/samples.ts';
import { notch } from '../state/NotchStore.ts';
import { ask } from '../state/post.ts';

const TYPE = 'audio/webm';
const writtenSchema = z.object({ text: z.string() });

export function recordClip(stream: MediaStream) {
  const parts: Blob[] = [];
  const recorder = new MediaRecorder(stream, { mimeType: TYPE });
  recorder.ondataavailable = ({ data }) => {
    if (data.size) parts.push(data);
  };
  recorder.start();
  const finish = () =>
    new Promise<Blob>(resolve => {
      const done = () => resolve(new Blob(parts, { type: TYPE }));
      if (recorder.state === 'inactive') return done();
      recorder.onstop = done;
      recorder.stop();
    });
  return { finish };
}

const languageOf = (isTalk: boolean) => (isTalk && notch.state.news.talk?.language ? 'multi' : 'en');

export async function writeDown(clip: Blob, isTalk: boolean) {
  const audio = toBase64(await clip.arrayBuffer());
  const request = { audio, mimeType: TYPE, language: languageOf(isTalk) };
  const { text } = await ask('/rpc/AiService/TranscribeAudio', request, writtenSchema);
  return text.trim();
}
