import { languageSwitchSchema, learnedSchema, tidiedSchema } from '@shared/composer.ts';
import { callBrok } from '@/lib/api.ts';
import { listen, type Recorder } from '@/lib/sound/listen.ts';
import { wordsOf } from '@/lib/saving.ts';
import { Store } from '@/lib/Store.ts';
import { wait } from '@/lib/wait.ts';
import type { ComposerTools, Dictating } from '../composer.ts';
import type { MessageField } from '../field/MessageField.ts';
import { ghostOf, joined, NO_GHOST, plainWords, type Around, type GhostText } from './ghostWords.ts';
import { Levels } from './Levels.ts';

const PAUSE_MS = 350;
const SETTLE_MS = 260;
const TIDY_WAIT_MS = 8500;
const NOTICE_S = 3;
const LIMITS = { silenceMs: 30_000, emptyMs: 12_000, maxMs: 180_000 };

export type Phase = 'idle' | 'listening' | 'polishing' | 'landing';
export interface DictationState {
  phase: Phase;
  ghost: GhostText;
}
type DictationTools = Pick<ComposerTools, 'onNote' | 'onDraft' | 'openedBot'> & {
  field: () => MessageField;
  onChange: () => void;
};

export class Dictation extends Store<DictationState> implements Dictating {
  levels = new Levels();
  #tools: DictationTools;
  #run = 0;
  #recorder: Recorder | null = null;
  #around: Around = { before: '', after: '' };
  #said = '';
  #original = '';
  #botId = '';
  #guess: { of: string; tidied: Promise<string> } | null = null;
  #guessTimer = 0;
  #last: { botId: string; text: string } | null = null;
  #hasLanded = false;
  #finishing: Promise<void> | null = null;

  constructor(tools: DictationTools) {
    super({ phase: 'idle', ghost: NO_GHOST });
    this.#tools = tools;
  }

  active = () => this.state.phase === 'listening' || this.state.phase === 'polishing';

  async start() {
    if (this.active()) return;
    const run = ++this.#run;
    this.#begin();
    try {
      const recorder = await listen({
        ...LIMITS,
        agentId: this.#botId,
        onLevel: peak => {
          if (run === this.#run) this.levels.add(peak);
        },
        onText: ({ text, shown, partial }) => {
          if (run !== this.#run || this.state.phase !== 'listening') return;
          this.#show({ said: shown ?? text, partial });
          this.#guessSoon(text);
        },
      });
      if (run !== this.#run) return recorder.cancel();
      this.#recorder = recorder;
      this.#finishing = recorder.done.then(
        heard => this.#finish(run, heard),
        problem => this.#fail(run, problem),
      );
    } catch (problem) {
      this.#fail(run, problem);
    }
  }

  stop = async () => {
    if (this.state.phase === 'listening') {
      this.#enter('polishing');
      if (this.#recorder) this.#recorder.stop();
      else this.cancel();
    }
    await this.#finishing;
    return this.#hasLanded;
  };

  cancel = () => {
    if (!this.active()) return;
    this.#stopRecorder();
    this.#putBack();
    this.#tools.field().focus();
  };

  leave = () => {
    if (!this.active()) return;
    this.#stopRecorder();
    this.#rest();
  };

  sent = (words: string) => {
    const last = this.#last;
    this.#last = null;
    if (last?.botId !== this.#tools.openedBot() || !words || words.includes(last.text)) return;
    callBrok('dictate-learn', { heard: last.text, sent: words }, learnedSchema).then(
      ({ learned }) => {
        if (learned?.length) this.#tools.onNote(`Brok will remember ${learned.join(', ')}`);
      },
      () => {},
    );
  };

  typed() {
    if (this.state.phase === 'landing') this.set({ phase: 'idle', ghost: NO_GHOST });
  }

  addBefore(words: string) {
    this.#original = `${words}\n${this.#original}`;
    this.#around = { ...this.#around, before: `${words}\n${this.#around.before}` };
    this.#show({ said: this.#said });
  }

  #begin() {
    const field = this.#tools.field();
    const [from, to] = field.selection;
    this.#around = { before: field.words.slice(0, from), after: field.words.slice(to) };
    this.#said = '';
    this.#original = field.words;
    this.#botId = this.#tools.openedBot();
    this.#last = null;
    this.#hasLanded = false;
    this.set({ phase: 'listening', ghost: ghostOf(NO_GHOST, { said: '' }, this.#around) });
    this.#tools.onChange();
    field.focus();
  }

  #enter(phase: Phase) {
    this.set({ ...this.state, phase });
    this.#tools.onChange();
  }

  #write(said: string) {
    const field = this.#tools.field();
    this.#said = said;
    field.words = said ? joined(said, this.#around) : this.#original;
    if (!this.#around.after) field.scrollToEnd();
    this.#tools.onChange();
  }

  #show(heard: { said: string; partial?: string; changedFrom?: string }) {
    this.#write(heard.said);
    this.set({ ...this.state, ghost: ghostOf(this.state.ghost, heard, this.#around) });
  }

  #rest() {
    clearTimeout(this.#guessTimer);
    this.#recorder = null;
    this.#guess = null;
    this.levels.clear();
    this.set({ phase: 'idle', ghost: NO_GHOST });
    this.#tools.onChange();
  }

  #putBack() {
    this.#write('');
    this.#rest();
  }

  #stopRecorder() {
    this.#run++;
    this.#recorder?.cancel();
  }

  #fail(run: number, problem: unknown) {
    if (run !== this.#run) return;
    this.#putBack();
    this.#tools.onNote(wordsOf(problem));
  }

  #tidy = (text: string) => {
    const words = { text, agentId: this.#botId, before: this.#around.before };
    const tidied = callBrok('dictate-polish', words, tidiedSchema).then(
      answer => answer.text ?? '',
      () => '',
    );
    return Promise.race([tidied, wait(TIDY_WAIT_MS).then(() => '')]);
  };

  #guessSoon(text: string) {
    clearTimeout(this.#guessTimer);
    this.#guessTimer = window.setTimeout(() => {
      const of = plainWords(text);
      if (of && this.#guess?.of !== of) this.#guess = { of, tidied: this.#tidy(text) };
    }, PAUSE_MS);
  }

  #hearNothing() {
    const recorder = this.#recorder;
    if ((recorder?.seconds?.() ?? 0) > NOTICE_S)
      this.#tools.onNote(`Brok heard nothing from ${recorder?.name}. Check it in Settings, Voice.`);
    this.#putBack();
    this.#tools.field().focus();
  }

  async #finish(run: number, heard: string | null) {
    if (run !== this.#run) return;
    if (!heard) return this.#hearNothing();
    const shown = this.#recorder?.look?.(heard) ?? heard;
    this.#show({ said: shown });
    this.#enter('polishing');
    const asked = await callBrok('dictate-language', { said: heard }, languageSwitchSchema).catch(() => null);
    if (run !== this.#run) return;
    if (asked?.switched) {
      this.#putBack();
      this.#tools.field().focus();
      this.#tools.onNote(asked.message ?? '');
      return;
    }
    const guess = this.#guess?.of === plainWords(heard) ? this.#guess.tidied : this.#tidy(heard);
    const text = (await guess) || shown;
    if (run === this.#run) this.#land(run, text, heard);
  }

  #land(run: number, text: string, heard: string) {
    this.#show({ said: text, changedFrom: heard });
    const { ghost } = this.state;
    this.#rest();
    this.#last = { botId: this.#botId, text };
    this.#hasLanded = true;
    const field = this.#tools.field();
    field.focus();
    field.placeCaret(field.words.length - this.#around.after.length);
    this.set({ phase: 'landing', ghost });
    setTimeout(() => {
      if (run === this.#run) this.typed();
    }, SETTLE_MS);
    this.#tools.onDraft();
  }
}
