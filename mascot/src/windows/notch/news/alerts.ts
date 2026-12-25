import { alertsSchema, type NotchAlert } from '@shared/notch.ts';
import { prepareSpeech } from '@/lib/sound/speech.ts';
import { wait } from '@/lib/wait.ts';
import { notch } from '../state/NotchStore.ts';
import { rest } from '../state/phase.ts';
import { read } from '../state/post.ts';
import { forSpeech } from '../talk/words.ts';
import { playCue } from '../voice/cues.ts';
import { dropOldAlerts, speakPolitely } from '../voice/lane.ts';
import { play } from '../voice/player.ts';
import { showNotice } from './notices.ts';

const POLL_MS = 3000;
const MOST_NEW = 3;
const ANSWER_MS = 14_000;
const LOOK_EVERY_MS = 250;
const AFTER_SPEECH_MS = 4000;
const LONGEST_SPOKEN = 240;

let lastAt = Date.now();

async function stayForReading() {
  const end = Date.now() + ANSWER_MS;
  while (Date.now() < end || notch.state.isHovering) await wait(LOOK_EVERY_MS);
}
async function sayAlert({ botName, message }: NotchAlert, isClosed: () => boolean) {
  await play(prepareSpeech(forSpeech(`${botName} here. ${message}`).slice(0, LONGEST_SPOKEN)));
  if (!isClosed()) await wait(AFTER_SPEECH_MS);
}
async function showAlert(alert: NotchAlert) {
  playCue(alert.kind === 'error' ? 'needs' : 'done');
  await showNotice(alert, isClosed =>
    alert.kind === 'answer' ? stayForReading() : sayAlert(alert, isClosed),
  );
  rest();
}

async function look() {
  const { alerts, unread } = await read(`/brok/alerts?after=${lastAt}`, alertsSchema);
  notch.change({ unread: unread ?? 0 });
  lastAt = Math.max(lastAt, ...alerts.map(({ ts }) => ts));
  for (const alert of alerts.slice(-MOST_NEW)) void speakPolitely('alert', () => showAlert(alert));
  if (alerts.length) dropOldAlerts();
}
export async function watchAlerts() {
  await look().catch(() => undefined);
  setTimeout(() => void watchAlerts(), POLL_MS);
}
