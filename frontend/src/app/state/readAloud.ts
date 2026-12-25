import { playSpeech, type Playback } from '@/lib/sound/playSpeech.ts';
import { prepareSpeech } from '@/lib/sound/speech.ts';
import { Store } from '@/lib/Store.ts';
import { note } from './note.ts';

const NEEDS_A_KEY = 'Read aloud needs a Deepgram key in Settings, Brain';

class ReadingAloud extends Store<string> {
  #playing: Playback | null = null;

  constructor() {
    super('');
  }

  stop() {
    const playing = this.#playing;
    if (!playing) return;
    this.#playing = null;
    this.set('');
    playing.stop();
  }

  toggle(rowId: string, words: string) {
    const before = this.state;
    this.stop();
    if (before === rowId) return;
    const speech = prepareSpeech(words);
    const playing = playSpeech(speech);
    this.#playing = playing;
    this.set(rowId);
    void playing.ended.then(() => {
      if (this.#playing !== playing) return;
      this.#playing = null;
      this.set('');
      if (speech.hasFailed) note(NEEDS_A_KEY);
    });
  }
}

export const readingAloud = new ReadingAloud();
