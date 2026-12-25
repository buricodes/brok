import { execFile } from 'node:child_process';
import { wait } from '../lib/wait.ts';
import { askMacLater } from '../native/index.ts';
import { prefs, savePrefs } from '../prefs/index.ts';

const ANSWER_MS = 60_000;
const HEARD_AFTER_MS = 250;
const PLAYERS = new Map([
  ['com.spotify.client', 'Spotify'],
  ['com.apple.Music', 'Music'],
]);
const COMMANDS = new Map<unknown, string>([
  ['toggle', 'playpause'],
  ['next', 'next track'],
  ['back', 'previous track'],
]);

export interface Music {
  app?: string;
  state: string;
  title?: string;
  artist?: string;
  length?: number;
  at?: number;
  read?: number;
  art?: string;
}

interface Answer {
  text: string;
  hasFailed?: boolean;
  isDenied?: boolean;
}

let player = '';
let music: Music | null = null;
let hasAsked = false;
let isReading = false;

export const currentMusic = () => music;

const askPlayer = (script: string) =>
  new Promise<Answer>(resolve =>
    execFile('/usr/bin/osascript', ['-e', script], { timeout: ANSWER_MS }, (error, output, problem) => {
      if (!error) return resolve({ text: String(output).trim() });
      const isDenied = /-1743|not allowed|not authori/i.test(String(problem));
      resolve({ text: '', hasFailed: true, isDenied });
    }),
  );

const trackScript = (id: string, extra: string) => `if application id "${id}" is running then
tell application id "${id}"
if player state is stopped then return "stopped"
set t to current track
set AppleScript's text item delimiters to "\\n"
return {player state as text, name of t, artist of t, (duration of t) as text, (player position) as text${extra}} as text
end tell
end if
return "stopped"`;

function rememberAllowed(isAllowed: boolean) {
  if (!!prefs.musicOk === isAllowed) return;
  prefs.musicOk = isAllowed;
  savePrefs();
}

const asNumber = (text = '') => Number(text.replace(',', '.')) || 0;

export function trackIn(text: string, isSpotify: boolean) {
  const [state = '', title, artist, length, at, art = ''] = text.split('\n');
  if (state !== 'playing' && state !== 'paused') return { state: 'stopped' };
  return {
    state,
    title,
    artist,
    length: isSpotify ? asNumber(length) / 1000 : asNumber(length),
    at: asNumber(at),
    read: Date.now(),
    art: /^https:\/\//.test(art) ? art : '',
  };
}

async function readTrack(): Promise<Music | null> {
  if (!player) return null;
  const app = PLAYERS.get(player);
  if (!prefs.musicOk && !hasAsked) return { app, state: 'unread' };
  const isSpotify = player === 'com.spotify.client';
  const answer = await askPlayer(trackScript(player, isSpotify ? ', artwork url of t' : ''));
  if (answer.isDenied) rememberAllowed(false);
  if (answer.hasFailed) return { app, state: answer.isDenied ? 'denied' : 'stopped' };
  rememberAllowed(true);
  return { app, ...trackIn(answer.text, isSpotify) };
}

export async function readMusic() {
  if (isReading) return;
  isReading = true;
  try {
    music = await readTrack();
  } finally {
    isReading = false;
  }
}

export async function findPlayer() {
  const running = (await askMacLater('running')).map(app => app.bundleId);
  const found = [...PLAYERS.keys()].filter(id => running.includes(id));
  if (found.includes(player)) return;
  player = found[0] || '';
  music = null;
}

export async function askForMusic() {
  if (!player) return true;
  if (!prefs.musicOk && hasAsked) return false;
  if (!prefs.musicOk) hasAsked = true;
  await readMusic().catch(() => {});
  return true;
}

export async function controlMusic(wanted: unknown) {
  const command = COMMANDS.get(wanted);
  if (!player || !command) return false;
  await askPlayer(`tell application id "${player}" to ${command}`);
  await wait(HEARD_AFTER_MS);
  await readMusic().catch(() => {});
  return true;
}

export function openPlayer() {
  if (!player) return false;
  askPlayer(`tell application id "${player}" to activate`);
  return true;
}
