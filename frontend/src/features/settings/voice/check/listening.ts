import { listen } from '@/lib/sound/listen.ts';
import { closeStream, openMicrophone } from '@/lib/sound/microphone.ts';
import { wait } from '@/lib/wait.ts';
import { ENOUGH_WORDS, LINE, matchLine } from './line.ts';

const QUIET_END_MS = 1500;
const NOTHING_MS = 7000;
const LONGEST_MS = 16_000;
const LINE_DONE_MS = 450;
const WITHOUT_WORDS_MS = 6000;

export interface HeardLine {
  text: string;
  loudest: number;
}
interface LineListener {
  onStart: () => void;
  onLevel: (peak: number) => void;
  onWords: (upTo: number) => void;
}

export async function hearLine(run: AbortSignal, { onStart, onLevel, onWords }: LineListener) {
  const listening = listen({
    silenceMs: QUIET_END_MS,
    emptyMs: NOTHING_MS,
    maxMs: LONGEST_MS,
    onLevel,
    onText({ text }) {
      if (run.aborted) return;
      const { hits, upTo } = matchLine(text);
      onWords(upTo);
      const isWhole = upTo === LINE.length && hits >= ENOUGH_WORDS;
      if (isWhole) setTimeout(() => void listening.then(({ stop }) => stop()), LINE_DONE_MS);
    },
  });
  const recorder = await listening;
  if (run.aborted) return recorder.cancel();
  run.addEventListener('abort', recorder.cancel);
  onStart();
  const text = (await recorder.done) ?? '';
  return { text, loudest: recorder.loudest() } satisfies HeardLine;
}

export async function hearSound(run: AbortSignal, onStart: () => Promise<void>): Promise<HeardLine> {
  const { stream } = await openMicrophone();
  try {
    if (!run.aborted) {
      await onStart();
      await wait(WITHOUT_WORDS_MS);
    }
  } finally {
    closeStream(stream);
  }
  return { text: '', loudest: 0 };
}
