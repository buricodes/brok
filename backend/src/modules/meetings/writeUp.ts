import * as Config from '../../config/config.ts';
import { now } from '../../lib/store.ts';
import { packAudio } from './audio.ts';
import { changed } from './changes.ts';
import { writeNotes } from './notes/index.ts';
import { offers } from './offers.ts';
import { repair } from './repair.ts';
import { findMeeting, getMeeting, saveMeetings } from './repository.ts';

const OFFERED_MS = 12_000;

function explain({ message }: Error) {
  if (/heard/.test(message)) return message;
  return Config.apiReady()
    ? 'The notes could not be written just now. What was said is saved.'
    : 'Brok writes notes with its own model. Add an API key in Settings, Accounts and keys, then try again. What was said is saved.';
}

export async function writeUp(id: string) {
  const isWhole = await repair(getMeeting(id));
  packAudio(id, isWhole)
    .catch(() => {})
    .finally(changed);
  try {
    await writeNotes(id);
    offers.ready = { id, until: now() + OFFERED_MS };
  } catch (error) {
    const meeting = findMeeting(id);
    if (!meeting) return;
    meeting.state = 'failed';
    meeting.error = explain(error as Error);
    saveMeetings();
  }
  changed();
}
