import type { Writable } from 'node:stream';

const QUIET_MS = 5000;

export class ClaudeInput {
  declare stream: Writable;
  declare isOpen: boolean;
  declare sent: number;
  declare heard: number;
  readonly #clean: (text: string) => string;
  constructor(stream: Writable, clean: (text: string) => string) {
    this.#clean = clean;
    this.stream = stream;
    this.isOpen = true;
    this.sent = 0;
    this.heard = 0;
    stream.on('error', () => (this.isOpen = false));
  }
  write(text: string) {
    if (!this.isOpen) return false;
    this.sent++;
    this.stream.write(
      JSON.stringify({ type: 'user', message: { role: 'user', content: this.#clean(text) } }) + '\n',
    );
    return true;
  }
  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    try {
      this.stream.end();
    } catch {}
  }
  closeWhenRead(lastActivity: () => number) {
    if (this.heard >= this.sent) return this.close();
    const before = lastActivity();
    setTimeout(() => lastActivity() === before && this.close(), QUIET_MS);
  }
}
