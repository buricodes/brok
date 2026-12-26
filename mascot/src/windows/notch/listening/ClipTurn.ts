import { closeStream, type Microphone } from '@/lib/sound/microphone.ts';
import { peakOf } from '@/lib/sound/samples.ts';
import { FAULTS } from './faults.ts';
import type { Heard, TurnHooks } from './LiveTurn.ts';
import { recordClip, writeDown } from './recording.ts';
import type { TurnEnd } from './TurnEnd.ts';

const LEAST_BYTES = 1200;
const NO_WORDS = { certain: '', isOpen: false };

export class ClipTurn {
  private readonly microphone: Microphone;
  private readonly clip: ReturnType<typeof recordClip>;
  private readonly context = new AudioContext();
  private readonly turnEnd: TurnEnd;
  private readonly isTalk: boolean;
  private frame = 0;

  constructor(microphone: Microphone, turnEnd: TurnEnd, { onOver, isTalk }: TurnHooks) {
    this.turnEnd = turnEnd;
    this.isTalk = isTalk;
    this.microphone = microphone;
    this.clip = recordClip(microphone.stream);
    const analyser = this.context.createAnalyser();
    analyser.fftSize = 1024;
    this.context.createMediaStreamSource(microphone.stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const look = () => {
      analyser.getFloatTimeDomainData(samples);
      const over = turnEnd.judge(peakOf(samples), NO_WORDS);
      if (over) return onOver(over);
      this.frame = requestAnimationFrame(look);
    };
    look();
  }

  get hasHeard() {
    return this.turnEnd.hasHeard;
  }

  drop() {
    cancelAnimationFrame(this.frame);
    void this.clip.finish();
    this.close();
  }

  async finish(): Promise<Heard> {
    cancelAnimationFrame(this.frame);
    const clip = await this.clip.finish();
    this.close();
    if (clip.size < LEAST_BYTES) return { text: '' };
    try {
      return { text: await writeDown(clip, this.isTalk) };
    } catch {
      return { text: '', fault: FAULTS.service };
    }
  }

  private close() {
    void this.context.close();
    closeStream(this.microphone.stream);
  }
}
