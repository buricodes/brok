import { closeStream, openMicrophone } from '@/lib/sound/microphone.ts';
import { peakOf } from '@/lib/sound/samples.ts';
import { isSpeakerElsewhere } from '@/lib/sound/speakerDevice.ts';
import { mac } from '../bridge.ts';
import { notch } from '../state/NotchStore.ts';

const LOOK_EVERY_MS = 40;
const WARM_UP_MS = 500;
const LOUD_FOR_MS = 250;
const FIRST_ECHO = 0.02;
const TIMES_ECHO = 3;
const LEAST = { near: 0.03, elsewhere: 0.06 };

let latest = 0;
let stopWatching = () => {};

function followLevel(read: () => number, onCutIn: () => void) {
  let soundSince = 0;
  const least = isSpeakerElsewhere() ? LEAST.elsewhere : LEAST.near;
  let echo = FIRST_ECHO;
  let loudSince = 0;
  return setInterval(() => {
    const peak = read();
    const now = Date.now();
    if (notch.state.spoken.at >= 0) soundSince ||= now;
    if (!soundSince || now < soundSince + WARM_UP_MS) {
      echo = Math.max(echo, echo * 0.7 + peak * 0.3);
      return;
    }
    if (peak <= Math.max(least, echo * TIMES_ECHO)) {
      loudSince = 0;
      echo = echo * 0.9 + peak * 0.1;
      return;
    }
    loudSince ||= now;
    if (now - loudSince > LOUD_FOR_MS) onCutIn();
  }, LOOK_EVERY_MS);
}

export async function watchForCutIn(onCutIn: () => void) {
  const mine = ++latest;
  const microphone = await openMicrophone({ noiseSuppression: false, autoGainControl: false }).catch(
    () => null,
  );
  if (!microphone) return;
  const { stream } = microphone;
  if (latest !== mine) return closeStream(stream);
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Float32Array(analyser.fftSize);
  const read = () => {
    analyser.getFloatTimeDomainData(samples);
    return peakOf(samples);
  };
  const timer = followLevel(read, () => {
    mac().log('barge in');
    onCutIn();
  });
  stopWatching = () => {
    clearInterval(timer);
    closeStream(stream);
    void context.close();
  };
  notch.change({ canCutIn: true });
}

export function stopCutInWatch() {
  latest++;
  stopWatching();
  stopWatching = () => {};
  notch.change({ canCutIn: false });
}
