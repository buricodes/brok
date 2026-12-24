const QUIET_MS = 5000;

export class ClaudeInput {
  constructor(stream) {
    this.stream = stream;
    this.isOpen = true;
    this.sent = 0;
    this.heard = 0;
    stream.on('error', () => (this.isOpen = false));
  }
  write(text) {
    if (!this.isOpen) return false;
    this.sent++;
    this.stream.write(JSON.stringify({ type: 'user', message: { role: 'user', content: text } }) + '\n');
    return true;
  }
  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    try {
      this.stream.end();
    } catch {}
  }
  closeWhenRead(lastActivity) {
    if (this.heard >= this.sent) return this.close();
    const before = lastActivity();
    setTimeout(() => lastActivity() === before && this.close(), QUIET_MS);
  }
}
