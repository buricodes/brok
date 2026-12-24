import * as Transcript from '../transcript.mjs';

export class StreamedWords {
  constructor(transcript) {
    this.transcript = transcript;
    this.row = null;
    this.said = '';
  }
  add(text) {
    this.row ??= Transcript.append(this.transcript, {
      kind: 'message',
      role: 'assistant',
      content: '',
      isStreaming: true,
    });
    Transcript.update(this.transcript, this.row, { content: this.row.body.content + text });
  }
  end() {
    if (!this.row) return;
    this.said = this.row.body.content.trim() || this.said;
    Transcript.update(this.transcript, this.row, { isStreaming: false });
    this.row = null;
  }
}
