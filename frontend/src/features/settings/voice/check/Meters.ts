import type { Device, DeviceKind } from './sound.ts';

const EVERY_MS = 50;
const SAMPLES = 2048;
const LOUDEST_SHARE = 0.9;
const QUIETEST_SHARE = 0.1;
const LEAST_NOISE = 2e-4;
const MOST_CLEAR = 40;
export const FAINT_PEAK = 0.01;
const LEFT_ALONE: DeviceKind[] = ['bluetooth', 'phone', 'virtual', 'airplay'];

interface Meter {
  listener: AnalyserNode;
  samples: Float32Array<ArrayBuffer>;
  levels: number[];
  peak: number;
  level: number;
}
export interface Heard {
  peak: number;
  clear: number;
}
export type HeardByMic = Map<string, Heard>;

export function levelOf(samples: Float32Array) {
  return Math.sqrt(samples.reduce((sum, sample) => sum + sample * sample, 0) / samples.length);
}

function measure(meter: Meter) {
  meter.listener.getFloatTimeDomainData(meter.samples);
  meter.level = levelOf(meter.samples);
  meter.levels.push(meter.level);
  meter.peak = meter.samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), meter.peak);
}

function sumUp({ levels, peak }: Meter): Heard {
  const sorted = levels.toSorted((a, b) => a - b);
  const at = (share: number) => sorted[Math.floor((sorted.length - 1) * share)] ?? 0;
  if (peak < FAINT_PEAK) return { peak, clear: 0 };
  return { peak, clear: Math.min(MOST_CLEAR, at(LOUDEST_SHARE) / Math.max(at(QUIETEST_SHARE), LEAST_NOISE)) };
}

const listenTo = ({ id }: Device) =>
  navigator.mediaDevices
    .getUserMedia({
      audio: {
        deviceId: { exact: id },
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    })
    .catch(() => null);

export class Meters {
  #context = new AudioContext();
  #streams: MediaStream[] = [];
  #meters = new Map<string, Meter>();
  #timer: ReturnType<typeof setInterval> | undefined;
  #isClosed = false;

  async open(mics: Device[]) {
    await Promise.all(
      mics
        .filter(mic => mic.isInUse || !LEFT_ALONE.includes(mic.kind))
        .map(async mic => {
          const stream = await listenTo(mic);
          if (stream) this.#add(mic.name, stream);
        }),
    );
    if (this.#isClosed) return;
    this.#timer = setInterval(() => this.#meters.forEach(measure), EVERY_MS);
  }

  #add(name: string, stream: MediaStream) {
    if (this.#isClosed) return stream.getTracks().forEach(track => track.stop());
    const listener = this.#context.createAnalyser();
    listener.fftSize = SAMPLES;
    this.#context.createMediaStreamSource(stream).connect(listener);
    this.#streams.push(stream);
    this.#meters.set(name, { listener, samples: new Float32Array(SAMPLES), levels: [], peak: 0, level: 0 });
  }

  levelOf(mic: string) {
    return this.#meters.get(mic)?.level ?? 0;
  }

  peakOf(mic: string) {
    return this.#meters.get(mic)?.peak;
  }

  close(): HeardByMic {
    this.#isClosed = true;
    clearInterval(this.#timer);
    this.#streams.forEach(stream => stream.getTracks().forEach(track => track.stop()));
    this.#context.close().catch(() => {});
    return new Map([...this.#meters].map(([name, meter]) => [name, sumUp(meter)]));
  }
}
