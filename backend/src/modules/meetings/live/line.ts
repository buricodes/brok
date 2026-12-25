import * as Config from '../../../config/config.ts';
import { RATE } from '../audio.ts';
import type { LiveMeeting, PhoneLine } from '../types.ts';
import { isCurrent, tellSoon } from './current.ts';
import { noteGap, waitingFrom } from './gaps.ts';
import { takeWords } from './heard.ts';

const DEEPGRAM = process.env.BROK_DEEPGRAM_LIVE || 'wss://api.deepgram.com/v1/listen';
const TRY_AGAIN_MS = 1500;
const LONGEST_WAIT_MS = 30_000;
const SHORT_TROUBLE = 2;

function addressFor(channels: number, terms: string[]) {
  const query = new URLSearchParams({
    model: 'nova-3',
    language: 'en',
    encoding: 'linear16',
    sample_rate: String(RATE),
    channels: String(channels),
    interim_results: 'true',
    smart_format: 'true',
    punctuate: 'true',
    diarize: 'true',
  });
  if (channels > 1) query.set('multichannel', 'true');
  for (const term of terms) query.append('keyterm', term);
  return `${DEEPGRAM}?${query}`;
}

export async function dial(live: LiveMeeting) {
  const Vocabulary = await import('../../voice/vocabulary.ts');
  const terms = Vocabulary.terms('');
  if (!isCurrent(live) || live.stopping || live.line) return;
  const { channels } = live;
  const line: PhoneLine = { startsAt: waitingFrom(live), number: live.lines++, channels };
  const socket = new WebSocket(addressFor(channels, terms), ['token', Config.get().deepgramKey!]);
  live.line = socket;
  socket.onopen = () => {
    live.trouble = '';
    live.fails = 0;
    live.heardTo = Math.max(live.heardTo, line.startsAt);
    for (const sound of live.waiting.splice(0)) socket.send(sound);
  };
  socket.onmessage = ({ data }) => takeWords(live, line, data);
  const hangUp = () => {
    if (live.line === socket) lose(live);
  };
  socket.onclose = hangUp;
  socket.onerror = hangUp;
}

function lose(live: LiveMeeting) {
  const wasOpen = !live.fails && !live.waiting.length;
  live.line = null;
  live.settled?.();
  if (wasOpen) noteGap(live, live.heardTo, live.meeting.secs);
  live.unfinished = {};
  if (!isCurrent(live) || live.stopping) return;
  live.fails++;
  live.trouble =
    live.fails > SHORT_TROUBLE
      ? 'Brok cannot reach Deepgram. It is still recording, and writes down the rest when you stop.'
      : 'Brok lost the line for a moment. It is still recording.';
  tellSoon();
  const wait = Math.min(LONGEST_WAIT_MS, TRY_AGAIN_MS * 2 ** (live.fails - 1));
  setTimeout(() => {
    if (isCurrent(live) && !live.line) dial(live);
  }, wait);
}
