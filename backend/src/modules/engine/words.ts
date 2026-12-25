import * as Transcript from '../../lib/transcript.ts';
import type { Row } from '../../types/data.ts';

export class StreamedWords {
  declare transcript: string;
  declare row: Row | null;
  declare said: string;
  constructor(transcript: string) {
    this.transcript = transcript;
    this.row = null;
    this.said = '';
  }
  add(text: string) {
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
    this.said = this.row.body.content!.trim() || this.said;
    Transcript.update(this.transcript, this.row, { isStreaming: false });
    this.row = null;
  }
}
