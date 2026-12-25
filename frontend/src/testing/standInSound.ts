import { vi } from 'vitest';

export class StandInSocket {
  static readonly OPEN = 1;
  static all: StandInSocket[] = [];
  readyState = 0;
  sent: unknown[] = [];
  onopen: (() => void) | null = null;
  onclose: ((event: { code: number }) => void) | null = null;
  onerror: (() => void) | null = null;
  onmessage: ((event: { data: string }) => void) | null = null;
  readonly address: string;
  constructor(address: string) {
    this.address = address;
    StandInSocket.all.push(this);
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  send(message: unknown) {
    this.sent.push(message);
  }
  close(code = 1000) {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose?.({ code });
  }
  say(news: object) {
    this.onmessage?.({ data: JSON.stringify(news) });
  }
  words(transcript: string, more: object = {}) {
    this.say({ type: 'Results', channel: { alternatives: [{ transcript }] }, ...more });
  }
}

export class StandInTrack {
  readyState = 'live';
  isStopped = false;
  label: string;
  private onEnded: (() => void)[] = [];
  constructor(label: string) {
    this.label = label;
  }
  stop() {
    this.isStopped = true;
  }
  addEventListener(_: string, listener: () => void) {
    this.onEnded.push(listener);
  }
  unplug() {
    this.onEnded.forEach(listener => listener());
  }
}
export class StandInStream {
  readonly tracks: StandInTrack[];
  constructor(tracks: StandInTrack[]) {
    this.tracks = tracks;
  }
  getTracks = () => this.tracks;
  getAudioTracks = () => this.tracks;
}

type Heard = (event: { inputBuffer: object }) => void;
class StandInNode {
  gain = { value: 1 };
  onaudioprocess: Heard | null = null;
  connect = () => this;
  disconnect = () => undefined;
}
export class StandInContext {
  static all: StandInContext[] = [];
  state = 'running';
  currentTime = 0;
  destination = {};
  isClosed = false;
  tap = new StandInNode();
  gains: StandInNode[] = [];
  started: { at: number; seconds: number }[] = [];
  constructor() {
    StandInContext.all.push(this);
  }
  resume = () => Promise.resolve();
  close = () => {
    this.isClosed = true;
    return Promise.resolve();
  };
  createScriptProcessor = () => this.tap;
  createMediaStreamSource = () => new StandInNode();
  createChannelMerger = () => new StandInNode();
  createGain = () => {
    const gain = new StandInNode();
    this.gains.push(gain);
    return gain;
  };
  createBuffer = (_: number, length: number, rate: number) => {
    const samples = new Float32Array(length);
    return { duration: length / rate, getChannelData: () => samples };
  };
  createBufferSource = () => {
    const source = {
      buffer: { duration: 0 },
      onended: null,
      connect: () => undefined,
      stop: () => undefined,
      start: (at: number) => this.started.push({ at, seconds: source.buffer.duration }),
    };
    return source;
  };
  hear(...channels: number[][]) {
    const samples = channels.map(channel => new Float32Array(channel));
    this.tap.onaudioprocess?.({
      inputBuffer: {
        numberOfChannels: samples.length,
        getChannelData: (channel: number) => samples[channel],
      },
    });
  }
}

export class StandInMediaRecorder {
  static clipBytes = 4000;
  state = 'inactive';
  mimeType = 'audio/webm';
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  start() {
    this.state = 'recording';
  }
  stop() {
    this.state = 'inactive';
    this.ondataavailable?.({ data: new Blob([new Uint8Array(StandInMediaRecorder.clipBytes)]) });
    this.onstop?.();
  }
}

export const device = (kind: MediaDeviceKind, label: string, deviceId: string, groupId = deviceId) => ({
  kind,
  label,
  deviceId,
  groupId,
});

export function standInSound(devices: object[] = [device('audioinput', 'Desk mic', 'desk')]) {
  const getUserMedia = vi.fn<(wanted: object) => Promise<StandInStream>>(() =>
    Promise.resolve(new StandInStream([new StandInTrack('Desk mic')])),
  );
  StandInSocket.all = [];
  StandInContext.all = [];
  StandInMediaRecorder.clipBytes = 4000;
  vi.stubGlobal('WebSocket', StandInSocket);
  vi.stubGlobal('AudioContext', StandInContext);
  vi.stubGlobal('MediaRecorder', StandInMediaRecorder);
  vi.stubGlobal('MediaStream', StandInStream);
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia, enumerateDevices: () => Promise.resolve(devices) },
  });
  return { getUserMedia };
}
