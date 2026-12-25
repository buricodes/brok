import * as Deepgram from '../deepgram.ts';
import { transcribePcm } from './transcribe.ts';
import { USUAL_RATE } from './whisper.ts';
import type { SessionMessage, SessionNews } from '../types.ts';

const ONLINE_EVERY_MS = 2000;
const LOCAL_EVERY_MS = 1500;
const LEAST_NEW_BYTES = 16_000;
const LOG_EVERY_BYTES = 32_000;
const WAIT_MS = 50;
const PARTIAL_KIND = 1;
const FINAL_KIND = 3;
const CANCEL_TYPE = 2;

const pause = (duration: number) => new Promise(resolve => setTimeout(resolve, duration));

function loudest(sound: Buffer) {
  let most = 0;
  for (let i = 0; i + 1 < sound.length; i += 2) most = Math.max(most, Math.abs(sound.readInt16LE(i)));
  return most;
}

class ListeningSession {
  private sound = Buffer.alloc(0);
  private language = '';
  private rate = USUAL_RATE;
  private heardBytes = 0;
  private loggedBytes = 0;
  private lastText = '';
  private busy = false;
  private done = false;
  private readonly send: (news: SessionNews) => void;
  private readonly timer: NodeJS.Timeout;

  constructor(send: (news: SessionNews) => void) {
    this.send = send;
    this.timer = setInterval(
      () => this.sendWordsSoFar(),
      Deepgram.enabled() ? ONLINE_EVERY_MS : LOCAL_EVERY_MS,
    );
  }

  private async sendWordsSoFar() {
    if (this.busy || this.done || this.sound.length - this.heardBytes < LEAST_NEW_BYTES) return;
    this.busy = true;
    this.heardBytes = this.sound.length;
    const text = await transcribePcm(this.sound, this.language, this.rate);
    this.busy = false;
    if (this.done || !text || text === this.lastText) return;
    this.lastText = text;
    this.send({ text, isFinal: false, kind: PARTIAL_KIND });
  }

  private addSound(piece: Uint8Array) {
    this.sound = Buffer.concat([this.sound, Buffer.from(piece)]);
    if (this.sound.length - this.loggedBytes < LOG_EVERY_BYTES) return;
    this.loggedBytes = this.sound.length;
    const peak = loudest(this.sound.subarray(-LOG_EVERY_BYTES));
    console.error(`[stt] bytes=${this.sound.length} rate=${this.rate} peak=${peak}`);
  }

  feed({ payload }: { payload: SessionMessage }): 'cancel' | 'stop' | undefined {
    if (payload.case === 'control') return payload.value.type === CANCEL_TYPE ? 'cancel' : 'stop';
    if (payload.case === 'audio') this.addSound(payload.value.pcm16);
    if (payload.case === 'config') {
      this.language = payload.value.language;
      this.rate = payload.value.sampleRateHz || USUAL_RATE;
      this.send({ sessionStarted: true });
    }
    return undefined;
  }

  async finish(cancelled: boolean) {
    clearInterval(this.timer);
    if (cancelled) {
      this.done = true;
      return;
    }
    while (this.busy) await pause(WAIT_MS);
    this.done = true;
    const text = await transcribePcm(this.sound, this.language, this.rate);
    this.send({ text: text || this.lastText, isFinal: true, kind: FINAL_KIND });
  }
}

export const session = (send: (news: SessionNews) => void) => new ListeningSession(send);
