import { audioChoicesSchema, audioLevelSchema, type AudioChoices } from '@shared/audio.ts';
import { callBrok } from '@/lib/api.ts';
import { Store } from '@/lib/Store.ts';
import { inUse, loadSound, type Device, type Side, type Sound } from './sound.ts';

const LOOK_AGAIN_MS = 2500;

export class SoundDevices extends Store<Sound | null> {
  #isOpen = false;
  #isSliding = false;
  #timer: ReturnType<typeof setInterval> | undefined;
  #onProblem: (message: string) => void;

  constructor(onProblem: (message: string) => void) {
    super(null);
    this.#onProblem = onProblem;
  }

  open() {
    this.#isOpen = true;
    navigator.mediaDevices.addEventListener('devicechange', this.refresh);
    this.#timer = setInterval(() => {
      if (!document.hidden) void this.refresh();
    }, LOOK_AGAIN_MS);
    void this.refresh();
  }

  close() {
    this.#isOpen = false;
    navigator.mediaDevices.removeEventListener('devicechange', this.refresh);
    clearInterval(this.#timer);
  }

  inUse(side: Side) {
    return inUse(this.state?.[side]);
  }

  refresh = async () => {
    const next = await loadSound().catch(() => null);
    if (!next || !this.#isOpen || this.#isSliding) return;
    if (JSON.stringify(next) !== JSON.stringify(this.state)) this.set(next);
  };

  async choose(side: Side, name: string) {
    const sound = this.state;
    const chosen = sound?.[side].find(device => device.name === name);
    if (!sound || !chosen) return;
    this.set({ ...sound, [side]: sound[side].map(device => ({ ...device, isInUse: device === chosen })) });
    const isComputersChoice = chosen.isUsual && sound.saved.follow;
    await this.#save({ [side]: isComputersChoice ? null : this.#pinned(side, chosen) });
  }

  slide(side: Side, level: number) {
    this.#isSliding = true;
    this.#show(side, level);
  }

  async setLevel(side: Side, level: number) {
    this.#isSliding = false;
    const device = this.inUse(side);
    if (!device) return;
    this.#show(side, level);
    const { ok } = await callBrok('audio-level', { side, name: device.base, level }, audioLevelSchema);
    if (!ok) this.#onProblem(`${device.name} could not be changed. Use its own buttons.`);
  }

  setFollow(follow: boolean) {
    const pinOf = (side: Side) => {
      const device = this.inUse(side);
      return device && (!follow || !device.isUsual) ? this.#pinned(side, device) : null;
    };
    return this.#save({ follow, mic: pinOf('mic'), speaker: pinOf('speaker') });
  }

  setQuiet(quiet: boolean) {
    return this.#save({ quiet });
  }

  #pinned(side: Side, { name }: Device) {
    return { name, usual: this.state?.[side].find(device => device.isUsual)?.name };
  }

  #show(side: Side, level: number) {
    const sound = this.state;
    if (!sound) return;
    this.set({
      ...sound,
      [side]: sound[side].map(device => (device.isInUse ? { ...device, level } : device)),
    });
  }

  async #save(choices: Partial<AudioChoices>) {
    const saved = await callBrok('audio-set', choices, audioChoicesSchema);
    if (this.state) this.set({ ...this.state, saved });
    await this.refresh();
  }
}
