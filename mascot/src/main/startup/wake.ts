import { powerMonitor } from 'electron';
import { postToBrok } from '../brok/index.ts';

const AFTER_START_MS = 8000;
const AFTER_WAKE_MS = 4000;

const tellAwake = () => postToBrok('/brok/wake', {}).catch(() => {});
const tellSoon = () => setTimeout(tellAwake, AFTER_WAKE_MS);

export function tellWhenAwake() {
  powerMonitor.on('unlock-screen', tellSoon);
  powerMonitor.on('resume', tellSoon);
  powerMonitor.on('user-did-become-active', tellSoon);
  setTimeout(tellAwake, AFTER_START_MS);
}
