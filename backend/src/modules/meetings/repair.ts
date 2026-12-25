import fs from 'node:fs';
import type { FileHandle } from 'node:fs/promises';
import { BYTES_PER_SAMPLE, RATE, recordingOf } from './audio.ts';
import { readSegments, saveMeetings, writeSegments } from './repository.ts';
import type { Meeting, SpokenSegment } from './types.ts';

const PART_SECS = 600;
const FIRST_REPAIRED_SPEAKER = 90;

const byteAt = (secs: number) => Math.floor(secs * RATE) * BYTES_PER_SAMPLE;

async function hearPart(recording: FileHandle, from: number, to: number, ch: number) {
  const Deepgram = await import('../voice/deepgram.ts');
  const sound = Buffer.alloc(Math.max(0, byteAt(to - from)));
  const { bytesRead } = await recording.read(sound, 0, sound.length, byteAt(from));
  if (!bytesRead) return [];
  const heard = await Deepgram.hearRaw(sound.subarray(0, bytesRead), RATE);
  return heard.map(({ sp, at, end, text }): SpokenSegment => ({
    ch,
    sp: sp + FIRST_REPAIRED_SPEAKER,
    at: +(at + from).toFixed(2),
    end: +(end + from).toFixed(2),
    text,
  }));
}

async function fillGaps({ id, gaps = [] }: Meeting, recording: FileHandle) {
  const segments = readSegments(id);
  const channel = segments.some(({ ch }) => ch === 1) ? 1 : 0;
  while (gaps.length) {
    const [from, to] = gaps[0]!;
    const end = Math.min(to, from + PART_SECS);
    segments.push(...(await hearPart(recording, from, end, channel)));
    if (end < to) gaps[0] = [end, to];
    else gaps.shift();
    writeSegments(id, segments);
    saveMeetings();
  }
}

export async function repair(meeting: Meeting) {
  if (!meeting.gaps?.length) return true;
  if (!fs.existsSync(recordingOf(meeting.id))) return false;
  const recording = await fs.promises.open(recordingOf(meeting.id));
  try {
    await fillGaps(meeting, recording);
  } catch {
    return false;
  } finally {
    await recording.close();
  }
  delete meeting.gaps;
  saveMeetings();
  return true;
}
