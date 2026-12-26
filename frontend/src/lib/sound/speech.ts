import { postJson } from '@/lib/home.ts';

const BYTES_PER_SAMPLE = 2;
const MOST_ATTEMPTS = 2;

export const warmVoice = () => void postJson('/brok/speak-warm').catch(() => undefined);

interface SpeechOptions {
  voice?: string;
  isTalk?: boolean;
}

export class Speech {
  readonly text: string;
  readonly parts: Uint8Array[] = [];
  bytes = 0;
  isDone = false;
  hasFailed = false;
  onNews: (() => void) | null = null;
  private readonly request = new AbortController();
  private oddByte: Uint8Array | null = null;

  constructor(text: string, options: SpeechOptions = {}) {
    this.text = text;
    void this.load(options);
  }

  abort() {
    this.request.abort();
  }

  private async load(options: SpeechOptions) {
    for (let attempt = 0; attempt < MOST_ATTEMPTS && !this.isDone; attempt++) {
      this.hasFailed = !(await this.fetchSound(options));
      this.isDone = !this.hasFailed || this.bytes > 0 || this.request.signal.aborted;
    }
    this.isDone = true;
    this.tell();
  }

  private async fetchSound(options: SpeechOptions) {
    const { signal } = this.request;
    try {
      const answer = await postJson('/brok/speak', { text: this.text, ...options }, { signal });
      if (!answer.ok || !answer.body) return false;
      const reader = answer.body.getReader();
      for (let part = await reader.read(); !part.done; part = await reader.read()) this.take(part.value);
      return true;
    } catch {
      return false;
    }
  }

  private take(bytes: Uint8Array) {
    const whole = this.oddByte ? new Uint8Array([...this.oddByte, ...bytes]) : bytes;
    const end = whole.length - (whole.length % BYTES_PER_SAMPLE);
    this.oddByte = end < whole.length ? whole.slice(end) : null;
    if (!end) return;
    this.parts.push(whole.subarray(0, end));
    this.bytes += end;
    this.tell();
  }

  private tell() {
    const listener = this.onNews;
    this.onNews = null;
    listener?.();
  }
}

export const prepareSpeech = (text: string, options: SpeechOptions = {}) => new Speech(text, options);
