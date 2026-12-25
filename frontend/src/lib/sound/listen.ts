import { z } from 'zod';
import { HOME, postJson } from '@/lib/home.ts';
import { relaxWords, tidyWords } from './heardWords.ts';
import { LiveWords } from './LiveWords.ts';
import { closeStream, openMicrophone } from './microphone.ts';
import type { Microphone } from './microphone.ts';
import { peakOf, toBase64, toPcm16 } from './samples.ts';

export interface HeardWords {
  text: string;
  shown: string;
  partial: string;
}
interface ListenOptions {
  agentId?: string;
  silenceMs?: number;
  emptyMs?: number;
  maxMs?: number;
  onLevel?: (peak: number) => void;
  onText?: (heard: HeardWords) => unknown;
}
export interface Recorder {
  done: Promise<string | null>;
  stop: () => Promise<void>;
  cancel: () => void;
  look: (words: string) => string;
  name: string;
  loudest: () => number;
  seconds: () => number;
}

const RATE = 16_000;
const FRAME = 1024;
const VOICE_PEAK = 0.02;
const LONGEST_SETTLE_MS = 2500;
const LEAST_CLIP_BYTES = 2000;
const NO_KEY =
  'Brok hears you, but needs a Deepgram key to write it down. Add one in Settings, Accounts and keys.';

const sessionSchema = z.object({
  able: z.boolean().optional(),
  live: z.unknown().optional(),
  relaxed: z.boolean().optional(),
});
const writtenSchema = z.object({ text: z.string().nullish(), error: z.string().optional() });

async function askSession(agentId: string) {
  try {
    const answer = await fetch(`${HOME}/brok/stt-token?agent=${encodeURIComponent(agentId)}`);
    return sessionSchema.parse(await answer.json());
  } catch {
    return {};
  }
}

async function writeDownClip(clip: Blob) {
  if (clip.size < LEAST_CLIP_BYTES) return '';
  const audio = toBase64(await clip.arrayBuffer());
  const answer = await postJson('/brok/app/transcribe', { audio, mime: clip.type });
  const written = writtenSchema.safeParse(await answer.json().catch(() => null)).data;
  if (!answer.ok || !written || written.error) throw new Error(written?.error || 'Could not write that down');
  return tidyWords(written.text ?? '');
}

class Listening implements Recorder {
  readonly done: Promise<string | null>;
  readonly name: string;
  private resolve: (words: string | null) => void = () => {};
  private reject: (error: unknown) => void = () => {};
  private readonly startedAt = Date.now();
  private lastSoundAt = this.startedAt;
  private hasHeard = false;
  private isOver = false;
  private isClosed = false;
  private isRelaxed = false;
  private peak = 0;
  private readonly live = new LiveWords();
  private readonly stream: MediaStream;
  private readonly context = new AudioContext({ sampleRate: RATE });
  private readonly tap = this.context.createScriptProcessor(FRAME, 1, 1);
  private readonly backup: MediaRecorder;
  private readonly clip: Blob[] = [];
  private readonly options: ListenOptions;

  constructor({ stream, name }: Microphone, options: ListenOptions) {
    this.stream = stream;
    this.name = name;
    this.options = options;
    this.done = new Promise((resolve, reject) => {
      this.resolve = resolve;
      this.reject = reject;
    });
    this.done.catch(() => undefined);
    this.live.onWords = isNewPartial => this.report(isNewPartial);
    this.backup = new MediaRecorder(stream);
    this.backup.ondataavailable = ({ data }) => data.size && this.clip.push(data);
    this.backup.start();
    this.tap.onaudioprocess = ({ inputBuffer }) => this.hear(new Float32Array(inputBuffer.getChannelData(0)));
    this.context.createMediaStreamSource(stream).connect(this.tap);
    this.tap.connect(this.context.destination);
  }

  look = (words: string) => (this.isRelaxed ? relaxWords(words) : words);
  loudest = () => this.peak;
  seconds = () => (Date.now() - this.startedAt) / 1000;

  useSession(session: z.infer<typeof sessionSchema>) {
    this.isRelaxed = !!session.relaxed;
    if (session.able === false) this.refuse();
    else if (session.live) this.live.connect(this.options.agentId ?? '');
    else this.live.fail();
  }

  stop = async () => {
    if (this.isOver) return;
    this.isOver = true;
    this.tap.onaudioprocess = null;
    const clipIsReady = this.stopBackup();
    if (!this.live.hasFailed) {
      this.live.send(toPcm16([new Float32Array(RATE / 2)]));
      await this.live.finish(LONGEST_SETTLE_MS);
    }
    await clipIsReady;
    this.closeAll();
    await this.answer(this.live.all);
  };

  cancel = () => {
    if (this.isOver) return;
    this.end();
    this.resolve(null);
  };

  private refuse() {
    if (this.isClosed) return;
    this.end();
    this.reject(new Error(NO_KEY));
  }

  private end() {
    this.isOver = true;
    void this.stopBackup();
    this.closeAll();
  }

  private async answer(liveWords: string) {
    if (!this.hasHeard || (liveWords && !this.live.hasFailed)) return this.resolve(liveWords);
    try {
      const written = await writeDownClip(new Blob(this.clip, { type: this.backup.mimeType }));
      this.resolve(written || liveWords);
    } catch (error) {
      if (liveWords) this.resolve(liveWords);
      else this.reject(error);
    }
  }

  private report(isNewPartial: boolean) {
    if (isNewPartial) this.noteSound();
    const text = this.live.all;
    this.options.onText?.({ text, shown: this.look(text), partial: this.live.partial });
  }

  private noteSound() {
    this.hasHeard = true;
    this.lastSoundAt = Date.now();
  }

  private hear(samples: Float32Array) {
    const { silenceMs = 1800, emptyMs = 10_000, maxMs = 90_000, onLevel } = this.options;
    const peak = peakOf(samples);
    this.live.send(toPcm16([samples]));
    onLevel?.(peak);
    this.peak = Math.max(this.peak, peak);
    if (peak > VOICE_PEAK) this.noteSound();
    const now = Date.now();
    if (this.hasHeard && now - this.lastSoundAt > silenceMs) void this.stop();
    else if (!this.hasHeard && now - this.startedAt > emptyMs) this.cancel();
    else if (now - this.startedAt > maxMs) void this.stop();
  }

  private stopBackup() {
    return new Promise<void>(resolve => {
      if (this.backup.state === 'inactive') return resolve();
      this.backup.onstop = () => resolve();
      this.backup.stop();
    });
  }

  private closeAll() {
    this.isClosed = true;
    this.tap.onaudioprocess = null;
    this.tap.disconnect();
    this.context.close().catch(() => undefined);
    closeStream(this.stream);
    this.live.close();
  }
}

export async function listen(options: ListenOptions = {}): Promise<Recorder> {
  const session = askSession(options.agentId ?? '');
  const listening = new Listening(await openMicrophone(), options);
  void session.then(answer => listening.useSession(answer));
  return listening;
}
