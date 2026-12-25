import { aimAtSpeaker } from '@/lib/sound/speakerDevice.ts';
import { Store } from '@/lib/Store.ts';

interface Playing {
  at: number | null;
  isPlaying: boolean;
  moves: number;
}

class Recording extends Store<Playing> {
  #audio: HTMLAudioElement | null = null;

  constructor() {
    super({ at: null, isPlaying: false, moves: 0 });
  }

  quiet() {
    this.#audio?.pause();
    this.#audio = null;
    this.set({ ...this.state, at: null, isPlaying: false });
  }

  moveTo(at: number) {
    if (this.#audio) this.#audio.currentTime = at;
    this.set({ ...this.state, at, moves: this.state.moves + 1 });
  }

  playFrom(id: string, at: number) {
    const audio = this.#playerFor(id);
    this.moveTo(at);
    audio.play().then(
      () => this.set({ ...this.state, isPlaying: true }),
      () => {},
    );
  }

  async toggle(id: string) {
    const audio = this.#playerFor(id);
    if (this.state.isPlaying) return audio.pause();
    if (this.state.at) audio.currentTime = this.state.at;
    await audio.play();
    this.set({ ...this.state, isPlaying: true });
  }

  #playerFor(id: string) {
    if (this.#audio) return this.#audio;
    const audio = new Audio(`/brok/app/meeting-audio?id=${encodeURIComponent(id)}`);
    void aimAtSpeaker(audio);
    audio.ontimeupdate = () => {
      if (this.#audio === audio) this.set({ ...this.state, at: audio.currentTime });
    };
    audio.onended = audio.onpause = () => {
      if (this.#audio === audio) this.set({ ...this.state, isPlaying: false });
    };
    this.#audio = audio;
    return audio;
  }
}

export const recording = new Recording();
