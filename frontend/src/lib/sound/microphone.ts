import { currentDevices, plainName } from './devices.ts';

type Trouble = 'blocked' | 'none' | 'busy';

const WORDS: Record<Trouble, string> = {
  blocked: 'Your Mac is not letting Brok listen. Fix it in Settings, Voice.',
  none: 'No microphone is connected. Plug one in, then try again.',
  busy: 'The microphone could not be opened. Another app may be using it. Check it in Settings, Voice.',
};
const TROUBLES = new Map<string, Trouble>([
  ['NotAllowedError', 'blocked'],
  ['SecurityError', 'blocked'],
  ['NotFoundError', 'none'],
]);
const DEVICE_IS_GONE = ['OverconstrainedError', 'NotFoundError'];

export class MicrophoneError extends Error {
  code: Trouble;
  constructor(cause: unknown) {
    const code = TROUBLES.get((cause as Error | null)?.name ?? '') ?? 'busy';
    super(WORDS[code], { cause });
    this.code = code;
  }
}

export interface Microphone {
  stream: MediaStream;
  name: string;
}

async function openChosen(id: string, audio: MediaTrackConstraints) {
  const open = (constraints: MediaTrackConstraints) =>
    navigator.mediaDevices.getUserMedia({ audio: constraints });
  if (!id) return open(audio);
  try {
    return await open({ ...audio, deviceId: { exact: id } });
  } catch (error) {
    if (DEVICE_IS_GONE.includes((error as Error).name)) return open(audio);
    throw error;
  }
}

export async function openMicrophone(extra: MediaTrackConstraints = {}): Promise<Microphone> {
  const { mic, now, saved } = await currentDevices();
  const isUsual = !mic || mic === now.mic.usual;
  const audio = { echoCancellation: true, noiseSuppression: saved.quiet, autoGainControl: true, ...extra };
  try {
    const stream = await openChosen(isUsual ? '' : mic.id, audio);
    const name = plainName(stream.getAudioTracks()[0]?.label) || mic?.name || 'your microphone';
    return { stream, name };
  } catch (error) {
    throw new MicrophoneError(error);
  }
}

export const closeStream = (stream: MediaStream) => stream.getTracks().forEach(track => track.stop());
