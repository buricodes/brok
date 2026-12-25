import { LIVE_HOME, postJson } from '@/lib/home.ts';
import { closeStream, openMicrophone } from './microphone.ts';
import { toPcm16 } from './samples.ts';

export interface RecordedMeeting {
  id: string;
  host?: string;
  recorder?: boolean;
  paused?: boolean;
  mic?: boolean;
  call?: boolean;
}
type OpenCall = () => Promise<MediaStream | null>;

const RATE = 16_000;
const FRAME = 4096;
const MOST_WAITING = 240;
const RETRY_MS = 1000;
const TAKEN_OVER = 4000;

const tellHears = (hears: { mic?: boolean; call?: boolean | null }) =>
  void postJson('/brok/app/meet-set', { hears }).catch(() => undefined);
const orNothing = (opening: Promise<MediaStream | null>) => opening.catch(() => null);

export async function openCallSound() {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    video: { width: 16, height: 16, frameRate: 1 },
  });
  if (stream.getAudioTracks()[0]?.readyState === 'live') return stream;
  closeStream(stream);
  return null;
}
const openOwnVoice = async () => (await openMicrophone({ echoCancellation: false })).stream;

export class MeetingRecorder {
  private isOver = false;
  private isPaused = false;
  private streams: MediaStream[] = [];
  private context: AudioContext | null = null;
  private tap: ScriptProcessorNode | null = null;
  private socket: WebSocket | null = null;
  private readonly waiting: ArrayBuffer[] = [];
  private voice: GainNode | null = null;
  private call: GainNode | null = null;
  private meeting: RecordedMeeting;
  private readonly openCall: OpenCall | null;
  private readonly onTakenOver: () => void;
  private readonly onVoiceLost: () => void;

  constructor(
    meeting: RecordedMeeting,
    openCall: OpenCall | null,
    events: { onTakenOver: () => void; onVoiceLost: () => void },
  ) {
    this.meeting = meeting;
    this.openCall = openCall;
    this.onTakenOver = events.onTakenOver;
    this.onVoiceLost = events.onVoiceLost;
    void this.start();
  }

  get id() {
    return this.meeting.id;
  }

  change(meeting: RecordedMeeting) {
    this.meeting = meeting;
    this.isPaused = !!meeting.paused;
    if (this.voice) this.voice.gain.value = meeting.mic ? 1 : 0;
    if (this.call) this.call.gain.value = meeting.call ? 1 : 0;
  }

  stop() {
    this.isOver = true;
    if (this.tap) this.tap.onaudioprocess = null;
    this.tap?.disconnect();
    this.streams.forEach(closeStream);
    this.context?.close().catch(() => undefined);
    this.socket?.close();
  }

  private async start() {
    const voice = await orNothing(openOwnVoice());
    const call = this.openCall ? await orNothing(this.openCall()) : null;
    this.streams = [voice, call].filter(stream => stream !== null);
    if (this.isOver) return this.streams.forEach(closeStream);
    tellHears({ mic: !!voice, call: this.openCall ? !!call : null });
    if (!voice && !call) return;
    this.wire(voice, call);
    this.connect(call ? 2 : 1);
    this.change(this.meeting);
  }

  private wire(voice: MediaStream | null, call: MediaStream | null) {
    const channels = call ? 2 : 1;
    const context = new AudioContext({ sampleRate: RATE });
    const merger = context.createChannelMerger(channels);
    const tap = context.createScriptProcessor(FRAME, channels, 1);
    const plug = (stream: MediaStream, channel: number) => {
      const volume = context.createGain();
      volume.channelCount = 1;
      volume.channelCountMode = 'explicit';
      context.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(volume);
      volume.connect(merger, 0, channel);
      return volume;
    };
    this.context = context;
    this.tap = tap;
    if (voice) this.voice = plug(voice, 0);
    if (call) this.call = plug(call, 1);
    voice?.getAudioTracks()[0]?.addEventListener('ended', () => {
      if (!this.isOver) this.onVoiceLost();
    });
    call?.getAudioTracks()[0]?.addEventListener('ended', () => {
      if (!this.isOver) tellHears({ call: false });
    });
    tap.onaudioprocess = ({ inputBuffer }) => this.hear(inputBuffer);
    merger.connect(tap);
    tap.connect(context.destination);
    context.resume().catch(() => undefined);
  }

  private hear(sound: AudioBuffer) {
    if (this.isPaused) return;
    const channels = Array.from({ length: sound.numberOfChannels }, (_, channel) =>
      sound.getChannelData(channel),
    );
    const samples = toPcm16(channels);
    if (this.socket?.readyState === WebSocket.OPEN) return this.socket.send(samples);
    this.waiting.push(samples);
    if (this.waiting.length > MOST_WAITING) this.waiting.shift();
  }

  private connect(channels: number) {
    if (this.isOver) return;
    const socket = new WebSocket(
      `${LIVE_HOME}/brok/meet-live?id=${encodeURIComponent(this.id)}&channels=${channels}`,
    );
    this.socket = socket;
    socket.onopen = () => this.waiting.splice(0).forEach(samples => socket.send(samples));
    socket.onclose = ({ code }) => {
      if (this.isOver) return;
      if (code === TAKEN_OVER) this.onTakenOver();
      else setTimeout(() => this.connect(channels), RETRY_MS);
    };
  }
}
