import { postJson } from '@/lib/home.ts';

const BYTES_PER_SAMPLE = 2;

export const warmVoice = () => void postJson('/brok/speak-warm').catch(() => undefined);

export class Speech {
  readonly text: string;
  readonly parts: Uint8Array[] = [];
  bytes = 0;
  isDone = false;
  hasFailed = false;
  onNews: (() => void) | null = null;
  private readonly request = new AbortController();
  private oddByte: Uint8Array | null = null;

  constructor(text: string, voice?: string) {
    this.text = text;
    void this.load(voice);
  }

  abort() {
    this.request.abort();
  }

  private async load(voice?: string) {
    try {
      const answer = await postJson(
        '/brok/speak',
        { text: this.text, voice },
        { signal: this.request.signal },
      );
      if (!answer.ok || !answer.body) throw new Error(`speak ${answer.status}`);
      const reader = answer.body.getReader();
      for (let part = await reader.read(); !part.done; part = await reader.read()) this.take(part.value);
    } catch {
      this.hasFailed = true;
    }
    this.isDone = true;
    this.tell();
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

export const prepareSpeech = (text: string, options: { voice?: string } = {}) =>
  new Speech(text, options.voice);
