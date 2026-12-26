import { z } from 'zod';
import { LIVE_HOME } from '@/lib/home.ts';
import { tidyWords } from './heardWords.ts';

const newsSchema = z.object({
  type: z.string(),
  is_final: z.boolean().optional(),
  from_finalize: z.boolean().optional(),
  channel: z.object({ alternatives: z.array(z.object({ transcript: z.string() })) }).optional(),
});

function readNews(data: unknown) {
  try {
    return newsSchema.safeParse(JSON.parse(String(data))).data ?? null;
  } catch {
    return null;
  }
}

export class LiveWords {
  hasFailed = false;
  onWords: (isNewPartial: boolean) => void = () => {};
  private readonly certain: string[] = [];
  private unsure = '';
  private socket: WebSocket | null = null;
  private readonly waiting: (string | ArrayBuffer)[] = [];
  private isClosed = false;
  private settle: (() => void) | null = null;

  get all() {
    return tidyWords([...this.certain, this.unsure].join(' '));
  }
  get partial() {
    return tidyWords(this.unsure);
  }

  connect(agentId: string, { isTalk = false } = {}) {
    if (this.isClosed) return;
    const socket = new WebSocket(
      `${LIVE_HOME}/brok/stt-live?agent=${encodeURIComponent(agentId)}${isTalk ? '&talk=1' : ''}`,
    );
    this.socket = socket;
    socket.onopen = () => this.waiting.splice(0).forEach(message => socket.send(message));
    socket.onerror = () => this.fail();
    socket.onclose = () => {
      if (!this.isClosed && !this.settle) this.fail();
    };
    socket.onmessage = ({ data }) => this.read(data);
  }

  send(message: string | ArrayBuffer) {
    if (this.socket?.readyState === WebSocket.OPEN) this.socket.send(message);
    else if (!this.hasFailed) this.waiting.push(message);
  }

  fail() {
    this.hasFailed = true;
    this.settle?.();
  }

  finish(longestMs: number) {
    this.send(JSON.stringify({ type: 'Finalize' }));
    return new Promise<void>(resolve => {
      this.settle = resolve;
      setTimeout(resolve, longestMs);
    });
  }

  close() {
    this.isClosed = true;
    this.socket?.close();
  }

  private read(data: unknown) {
    const news = readNews(data);
    if (news?.type === 'Error') return this.fail();
    if (news?.type !== 'Results') return;
    const words = news.channel?.alternatives[0]?.transcript ?? '';
    if (news.is_final) {
      if (words) this.certain.push(words);
      this.unsure = '';
      this.onWords(false);
      if (news.from_finalize) this.settle?.();
    } else if (words && words !== this.unsure) {
      this.unsure = words;
      this.onWords(true);
    }
  }
}
