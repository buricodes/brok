import { LiveWords } from '@/lib/sound/LiveWords.ts';
import { closeStream, type Microphone } from '@/lib/sound/microphone.ts';
import { peakOf, toPcm16 } from '@/lib/sound/samples.ts';
import type { Notice } from '../state/types.ts';
import { showLoudness } from '../voice/loudness.ts';
import { FAULTS, nothingHeard } from './faults.ts';
import { recordClip, writeDown } from './recording.ts';
import type { TurnEnd, TurnOver } from './TurnEnd.ts';

const RATE = 16_000;
const FRAME = 1024;
const LOUDER = 3.2;
const LAST_WORDS_MS = 2500;
const HELD_LONG_MS = 2500;
const TAIL = new Float32Array(RATE / 2);

export interface Heard {
  text: string;
  fault?: Notice | null;
}
export interface TurnHooks {
  isFollowUp: boolean;
  isTalk: boolean;
  onWords: (all: string, partial: string) => void;
  onOver: (over: NonNullable<TurnOver>) => void;
}

export class LiveTurn {
  private readonly microphone: Microphone;
  private readonly turnEnd: TurnEnd;
  private readonly hooks: TurnHooks;
  private readonly words = new LiveWords();
  private readonly clip: ReturnType<typeof recordClip>;
  private readonly context = new AudioContext({ sampleRate: RATE });
  private readonly source: MediaStreamAudioSourceNode;
  private readonly processor: ScriptProcessorNode;

  constructor(microphone: Microphone, turnEnd: TurnEnd, hooks: TurnHooks) {
    this.microphone = microphone;
    this.turnEnd = turnEnd;
    this.hooks = hooks;
    this.clip = recordClip(microphone.stream);
    this.source = this.context.createMediaStreamSource(microphone.stream);
    this.processor = this.context.createScriptProcessor(FRAME, 1, 1);
    this.processor.onaudioprocess = ({ inputBuffer }) => this.hear(inputBuffer.getChannelData(0));
    this.source.connect(this.processor);
    this.processor.connect(this.context.destination);
    this.words.onWords = () => this.takeWords();
    this.words.connect('', { isTalk: hooks.isTalk });
  }

  get hasHeard() {
    return this.turnEnd.hasHeard;
  }

  drop() {
    this.processor.onaudioprocess = null;
    void this.clip.finish();
    this.close();
  }

  async finish(): Promise<Heard> {
    this.processor.onaudioprocess = null;
    const lasted = Date.now() - this.turnEnd.startedAt;
    const recorded = this.clip.finish();
    if (!this.words.hasFailed) {
      this.words.send(toPcm16([TAIL]));
      await this.words.finish(LAST_WORDS_MS);
    }
    const clip = await recorded;
    this.close();
    const text = this.words.all;
    if (!this.turnEnd.hasHeard) return { text, fault: this.silenceFault(lasted) };
    if (!this.words.hasFailed) return { text };
    try {
      return { text: (await writeDown(clip, this.hooks.isTalk)) || text };
    } catch {
      return { text, fault: text ? null : FAULTS.service };
    }
  }

  private silenceFault(lasted: number) {
    if (lasted <= HELD_LONG_MS || this.hooks.isFollowUp) return null;
    return nothingHeard(this.microphone.name);
  }

  private hear(samples: Float32Array) {
    const { words, turnEnd } = this;
    if (!words.hasFailed) words.send(toPcm16([samples]));
    const peak = peakOf(samples);
    showLoudness(Math.min(1, peak * LOUDER));
    const over = turnEnd.judge(peak, { certain: words.all, isOpen: !!words.partial });
    if (over) this.hooks.onOver(over);
  }

  private takeWords() {
    const { all, partial } = this.words;
    if (!all) return;
    this.turnEnd.noteWords();
    this.hooks.onWords(all, partial);
  }

  private close() {
    this.processor.disconnect();
    this.source.disconnect();
    void this.context.close();
    closeStream(this.microphone.stream);
    this.words.close();
  }
}
