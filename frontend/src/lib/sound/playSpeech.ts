import { aimAtSpeaker } from './speakerDevice.ts';
import { prepareSpeech } from './speech.ts';
import type { Speech } from './speech.ts';

export interface Playback {
  ended: Promise<void>;
  stop: () => void;
}
interface PlayOptions {
  context?: AudioContext;
  output?: AudioNode;
  onProgress?: (share: number) => void;
}

const RATE = 24_000;
const BYTES_PER_SECOND = RATE * 2;
const LETTERS_PER_SECOND = 15;
const LEAST_LEAD = 0.15;
const MOST_LEAD = 3;
const LEAD_KEPT = 0.7;
const FADE_SECONDS = 0.006;
const LONGEST_AIM_MS = 700;
const NEARLY_OUT = 0.02;
const START_DELAY = 0.05;
const END_GRACE_MS = 400;

let leadSeconds = LEAST_LEAD;
let sharedContext: AudioContext | null = null;

function toBuffer(context: AudioContext, parts: Uint8Array[], isFadedIn: boolean) {
  const length = parts.reduce((sum, part) => sum + part.length, 0) / 2;
  const buffer = context.createBuffer(1, length, RATE);
  const samples = buffer.getChannelData(0);
  let place = 0;
  for (const part of parts) {
    const view = new DataView(part.buffer, part.byteOffset, part.length);
    for (let at = 0; at < part.length; at += 2) samples[place++] = view.getInt16(at, true) / 0x8000;
  }
  if (!isFadedIn) return buffer;
  const fade = Math.min(length, Math.round(RATE * FADE_SECONDS));
  for (const [at, sample] of samples.subarray(0, fade).entries()) samples[at] = sample * (at / fade);
  return buffer;
}

class SpeechPlayer implements Playback {
  readonly ended: Promise<void>;
  private finish = () => {};
  private readonly sources: AudioBufferSourceNode[] = [];
  private isReady = false;
  private isStopped = false;
  private isDry = false;
  private stalls = 0;
  private partsTaken = 0;
  private bytesTaken = 0;
  private startsAt = 0;
  private endsAt = 0;
  private frame = 0;
  private readonly speech: Speech;
  private readonly context: AudioContext;
  private readonly output: AudioNode;
  private readonly onProgress?: (share: number) => void;

  constructor(speech: Speech, { context, output, onProgress }: PlayOptions) {
    this.speech = speech;
    this.context = context ?? (sharedContext ??= new AudioContext());
    this.output = output ?? this.context.destination;
    this.onProgress = onProgress;
    this.ended = new Promise(resolve => (this.finish = resolve));
    if (this.context.state !== 'running') this.context.resume().catch(() => undefined);
    if (onProgress) this.frame = requestAnimationFrame(this.showProgress);
    aimAtSpeaker(this.context).finally(this.begin);
    setTimeout(this.begin, LONGEST_AIM_MS);
  }

  stop = () => {
    if (this.isStopped) return;
    this.speech.abort();
    for (const source of this.sources) source.stop();
    this.close();
  };

  private begin = () => {
    if (this.isReady) return;
    this.isReady = true;
    this.pump();
  };

  private close = () => {
    if (this.isStopped) return;
    this.isStopped = true;
    cancelAnimationFrame(this.frame);
    this.speech.onNews = null;
    const wentWell = !this.stalls && this.speech.isDone && !this.speech.hasFailed;
    if (wentWell) leadSeconds = Math.max(LEAST_LEAD, leadSeconds * LEAD_KEPT);
    this.finish();
  };

  private showProgress = () => {
    if (this.isStopped) return;
    if (this.startsAt) {
      const known = this.endsAt - this.startsAt;
      const guess = Math.max(1, this.speech.text.length / LETTERS_PER_SECOND);
      const total = this.speech.isDone ? known : Math.max(known, guess);
      const share = (this.context.currentTime - this.startsAt) / total;
      this.onProgress?.(Math.min(1, Math.max(0, share)));
    }
    this.frame = requestAnimationFrame(this.showProgress);
  };

  private noteDry() {
    if (this.isDry) return;
    this.isDry = true;
    this.stalls++;
    leadSeconds = Math.min(MOST_LEAD, leadSeconds * 2 + 0.4);
  }

  private mustWait() {
    if (this.speech.isDone) return false;
    const ahead = this.startsAt ? this.endsAt - this.context.currentTime : 0;
    if (ahead > NEARLY_OUT) return false;
    if (this.startsAt) this.noteDry();
    return (this.speech.bytes - this.bytesTaken) / BYTES_PER_SECOND < leadSeconds;
  }

  private pump = () => {
    if (this.isStopped || !this.isReady) return;
    if (!this.mustWait() && this.partsTaken < this.speech.parts.length) this.playNewParts();
    if (!this.speech.isDone) this.speech.onNews = this.pump;
    else this.closeAtEnd();
  };

  private playNewParts() {
    const now = this.context.currentTime;
    const isResuming = this.endsAt < now + NEARLY_OUT;
    const parts = this.speech.parts.slice(this.partsTaken);
    const source = this.context.createBufferSource();
    source.buffer = toBuffer(this.context, parts, isResuming && this.startsAt > 0);
    source.connect(this.output);
    this.partsTaken = this.speech.parts.length;
    this.bytesTaken = this.speech.bytes;
    this.isDry = false;
    if (isResuming) this.endsAt = now + START_DELAY;
    source.start(this.endsAt);
    this.startsAt ||= this.endsAt;
    this.endsAt += source.buffer.duration;
    this.sources.push(source);
  }

  private closeAtEnd() {
    const last = this.sources.at(-1);
    if (!last) return this.close();
    last.onended = this.close;
    this.waitForEnd();
  }

  private waitForEnd() {
    const from = this.context.currentTime;
    const look = () => {
      const { currentTime } = this.context;
      if (this.isStopped) return;
      if (currentTime >= this.endsAt || currentTime === from) this.close();
      else this.waitForEnd();
    };
    setTimeout(look, Math.max(0, (this.endsAt - from) * 1000) + END_GRACE_MS);
  }
}

export const playSpeech = (speech: Speech, options: PlayOptions = {}): Playback =>
  new SpeechPlayer(speech, options);
export const readAloud = (text: string) => playSpeech(prepareSpeech(text));
