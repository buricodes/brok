import { z } from 'zod';
import { audioServiceSchema } from '@shared/audio.ts';
import { callBrok, getFromBrok, postToBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { Store } from '@/lib/Store.ts';
import { betterMic } from './betterMic.ts';
import { ENOUGH_WORDS, LINE, matchLine } from './line.ts';
import { hearLine, hearSound, type HeardLine } from './listening.ts';
import { FAINT_PEAK, Meters, type HeardByMic } from './Meters.ts';
import { playReply, type Reply } from './reply.ts';
import { reportOf } from './report.ts';
import { describe, type Result, type ResultButton, type ResultCode } from './results.ts';
import { LOW_LEVEL, type Side } from './sound.ts';
import { SoundDevices } from './SoundDevices.ts';

const DEAD_PEAK = 0.0015;
const LOUD_PEAK = 0.1;
const TURNED_UP = 75;
const HALF = 50;
const GREETING_MS = 1300;
const ASK_AGAIN_MS = 1500;

const permissionsSchema = z.object({ microphone: z.string().optional() });
const problemSchema = z.object({ code: z.enum(['blocked', 'none', 'busy']) });
const SERVICE_FAULTS: Record<string, ResultCode> = {
  none: 'key',
  refused: 'refused',
  offline: 'offline',
  down: 'down',
};

export interface CheckState {
  step: 'idle' | 'live' | 'reply' | 'end';
  words: number;
  said: number;
  result: Result | null;
  isAllowed: boolean;
  isCopied: boolean;
}
const START: CheckState = {
  step: 'idle',
  words: 0,
  said: 0,
  result: null,
  isAllowed: false,
  isCopied: false,
};

interface CheckOptions {
  onGoTo: (page: string) => void;
  onProblem: (message: string) => void;
}

export class VoiceCheck extends Store<CheckState> {
  readonly devices: SoundDevices;
  #options: CheckOptions;
  #run = new AbortController();
  #meters: Meters | null = null;
  #heard: HeardByMic = new Map();
  #reply: Reply | null = null;
  #voiceLevel = 0;
  #greetsUntil = 0;
  #watchedMic: string | undefined;
  #stopWatching = () => {};

  constructor(options: CheckOptions) {
    super(START);
    this.#options = options;
    this.devices = new SoundDevices(options.onProblem);
  }

  open() {
    this.#stopWatching = this.devices.subscribe(this.#noticeUnplugged);
    this.devices.open();
  }

  close() {
    this.#stopWatching();
    this.devices.close();
    this.#halt();
    this.set(START);
  }

  get voiceLevel() {
    return this.#voiceLevel;
  }
  get replyLevel() {
    return this.#reply?.level() ?? 0;
  }
  get isGreeting() {
    return Date.now() < this.#greetsUntil;
  }
  levelOf(mic: string) {
    return this.state.step === 'live' ? (this.#meters?.levelOf(mic) ?? 0) : 0;
  }

  press = (button: Pick<ResultButton, 'action' | 'device'>) => this.#attempt(this.#carryOut(button));
  choose = (side: Side, name: string) => this.#attempt(this.#choose(side, name));
  setLevel = (side: Side, level: number) => this.#attempt(this.devices.setLevel(side, level));
  setFollow = (isOn: boolean) => this.#attempt(this.devices.setFollow(isOn));
  setQuiet = (isOn: boolean) => this.#attempt(this.devices.setQuiet(isOn));

  #attempt(action: Promise<void>) {
    action.catch(problem => this.#options.onProblem(wordsOf(problem)));
  }

  async #choose(side: Side, name: string) {
    if (!this.devices.state?.[side].some(device => device.name === name)) return;
    this.#halt();
    this.#greetsUntil = side === 'speaker' ? Date.now() + GREETING_MS : 0;
    this.set({ ...this.state, step: 'idle', result: null });
    await this.devices.choose(side, name);
  }

  async #carryOut({ action, device = '' }: Pick<ResultButton, 'action' | 'device'>) {
    switch (action) {
      case 'again':
        return this.#test();
      case 'done':
        this.#halt();
        return this.set({ ...this.state, step: 'idle', result: null });
      case 'unheard':
        return this.#finish('unheard');
      case 'replay':
        return this.#replay();
      case 'keys':
        return this.#options.onGoTo('keys');
      case 'allow':
        return this.#waitForPermission();
      case 'louder':
        await this.devices.setLevel('mic', TURNED_UP);
        return this.#test();
      case 'volume':
        await this.devices.setLevel('speaker', HALF);
        return this.#replay();
      case 'mic':
        await this.#choose('mic', device);
        return this.#test();
      case 'speaker':
        await this.#choose('speaker', device);
        return this.#replay();
      case 'report':
        return this.#copyReport();
    }
  }

  async #test() {
    const run = this.#startRun();
    this.#heard = new Map();
    this.#watchedMic = undefined;
    this.set({ ...this.state, step: 'live', words: 0, said: 0, result: null });
    await this.devices.refresh();
    if (run.aborted) return;
    const sound = this.devices.state;
    if (!sound?.mic.length) return this.#finish('none');
    this.#watchedMic = this.devices.inUse('mic')?.name;
    try {
      const heard = await (sound.saved.writes ? this.#hearLine(run) : hearSound(run, this.#openMeters));
      if (heard && !run.aborted) await this.#judge(run, heard);
    } catch (problem) {
      const known = problemSchema.safeParse(problem);
      if (run.aborted) return;
      if (known.success) return this.#finish(known.data.code);
      await this.#blameService(run, 'unclear');
    }
  }

  #hearLine(run: AbortSignal) {
    return hearLine(run, {
      onStart: () => void this.#openMeters(),
      onLevel: peak => {
        this.#voiceLevel = peak;
      },
      onWords: words => {
        if (words > this.state.words) this.set({ ...this.state, words });
      },
    });
  }

  #openMeters = async () => {
    this.#meters = new Meters();
    await this.#meters.open(this.devices.state?.mic ?? []);
  };

  async #judge(run: AbortSignal, { text, loudest }: HeardLine) {
    const words = matchLine(text).hits;
    if (words >= ENOUGH_WORDS) return this.#answer(run, words);
    const mic = this.devices.inUse('mic');
    const name = mic?.name;
    const level = mic?.level ?? null;
    const peak = this.#meters?.peakOf(name ?? '') ?? loudest;
    if (level !== null && level < LOW_LEVEL && peak < LOUD_PEAK) return this.#finish('low', { level, words });
    if (peak < DEAD_PEAK) return this.#finish('silent', { name });
    if (!this.devices.state?.saved.writes) return this.#finish('key');
    if (peak < FAINT_PEAK) return this.#finish('faint', { name });
    if (text) return this.#finish('unclear', { words });
    await this.#blameService(run, 'unclear');
  }

  async #answer(run: AbortSignal, words: number) {
    this.#closeMeters();
    const speaker = this.devices.inUse('speaker');
    if (!this.devices.state?.saved.talks) return this.#finish('mute');
    if (speaker?.level === 0) return this.#finish('hushed', { name: speaker.name });
    this.set({ ...this.state, step: 'reply', words: LINE.length, said: 0 });
    this.#reply = playReply(run, said => {
      if (!run.aborted && said > this.state.said) this.set({ ...this.state, said });
    });
    const hadSound = await this.#reply.ended;
    if (run.aborted) return;
    if (hadSound) return this.#finish('good', { words, name: speaker?.name ?? 'your speaker' });
    await this.#blameService(run, 'down');
  }

  async #replay() {
    const run = this.#startRun();
    await this.devices.refresh();
    if (!run.aborted) await this.#answer(run, LINE.length);
  }

  async #blameService(run: AbortSignal, otherwise: ResultCode) {
    const { service } = await callBrok('audio-service', {}, audioServiceSchema).catch(() => ({
      service: 'down',
    }));
    if (!run.aborted) this.#finish(SERVICE_FAULTS[service ?? ''] ?? otherwise);
  }

  #finish(code: ResultCode, facts: Pick<Result, 'name' | 'level' | 'words'> = {}) {
    this.#closeMeters();
    this.#halt();
    const bestMic = betterMic(this.#heard, this.devices.state?.mic ?? [], this.devices.inUse('mic')?.name);
    const result = { code, at: new Date(), bestMic, ...facts };
    this.set({ ...this.state, step: 'end', result, isCopied: false });
  }

  #noticeUnplugged = () => {
    const before = this.#watchedMic;
    if (this.state.step !== 'live' || !before) return;
    this.#watchedMic = this.devices.inUse('mic')?.name;
    const isGone = !this.devices.state?.mic.some(mic => mic.name === before);
    if (isGone) this.#finish('gone', { name: before });
  };

  async #waitForPermission() {
    const run = this.#startRun();
    await postToBrok('/brok/permissions/open', { kind: 'microphone' }, doneSchema);
    const asking = setInterval(async () => {
      const allowed = await getFromBrok('/brok/permissions', permissionsSchema).catch(() => null);
      if (run.aborted || allowed?.microphone !== 'granted') return;
      this.set({ ...this.state, isAllowed: true });
      await this.#test();
    }, ASK_AGAIN_MS);
    run.addEventListener('abort', () => clearInterval(asking));
  }

  async #copyReport() {
    const { result, words, isAllowed } = this.state;
    const sound = this.devices.state;
    if (!result || !sound) return;
    const { title } = describe(result, { sound, isAllowed });
    await navigator.clipboard.writeText(reportOf({ result, title, words, sound, heard: this.#heard }));
    this.set({ ...this.state, isCopied: true });
  }

  #startRun() {
    this.#halt();
    return this.#run.signal;
  }

  #halt() {
    this.#run.abort();
    this.#run = new AbortController();
    this.#meters?.close();
    this.#meters = null;
    this.#reply = null;
    this.#voiceLevel = 0;
  }

  #closeMeters() {
    this.#heard = this.#meters?.close() ?? this.#heard;
    this.#meters = null;
    this.#voiceLevel = 0;
  }
}
