import fs from 'node:fs';
import path from 'node:path';
import { snapshot } from '../focus/snapshot.ts';
import { askHands } from '../hands.ts';
import type { Frame, Step } from '../types.ts';
import { fenced } from './describeScreen.ts';
import type { Job } from './types.ts';

const LONGEST_TEXT = 24_000;
const LONGEST_NAME = 50;
const SMALLEST_CLOSE_UP = 10;
const PASSWORD_APP = 'That app holds passwords and is off limits.';

async function refusePasswordApp() {
  if ((await askHands('live')).offLimits) throw new Error(PASSWORD_APP);
}

export async function takePicture(job: Job, region?: Frame | null) {
  await refusePasswordApp();
  const shot = await askHands('shot', region ? { region } : undefined);
  if (shot.error === 'screen')
    throw new Error(
      'Screen Recording permission is missing. Ask the user to turn on "Brok" in Privacy and Security, Screen Recording (the page is open).',
    );
  if (shot.error) throw new Error(shot.error);
  job.shot = { ...shot, pid: job.screen.pid };
  return shot;
}

const fileNameFor = (label?: string) =>
  String(label || 'screen')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, LONGEST_NAME) || 'screen';

export async function savePicture(job: Job, label?: string) {
  const shot = await takePicture(job);
  fs.mkdirSync(job.folder, { recursive: true });
  const position = String(job.files.length + 1).padStart(2, '0');
  const file = path.join(job.folder, `${position}-${fileNameFor(label)}.jpg`);
  fs.writeFileSync(file, Buffer.from(shot.jpeg, 'base64'));
  job.files.push(file);
  return `saved ${file}`;
}

export async function readWindow(job: Job) {
  await refusePasswordApp();
  const seen = await snapshot({ text: true, max: LONGEST_TEXT, pid: job.screen.pid || 0, mine: true });
  if (seen.offLimits) throw new Error(PASSWORD_APP);
  if (seen.none) throw new Error('That app is not open any more. Look again.');
  return fenced([seen.url && `Web page: ${seen.url}`, seen.text || '(no text)'].filter(Boolean).join('\n'));
}

export function placeOnScreen(job: Job, x: number, y: number) {
  const { shot } = job;
  if (!shot) throw new Error('Use look first, then give x and y in that picture.');
  return {
    x: Math.round(shot.originX + x * shot.perPixel),
    y: Math.round(shot.originY + y * shot.perPixel),
  };
}

export function closeUpOf(job: Job, { x, y, w, h }: Step): Frame | null {
  if (![x, y, w, h].every(Number.isFinite)) return null;
  if (w! < SMALLEST_CLOSE_UP || h! < SMALLEST_CLOSE_UP) throw new Error('That close-up is too small.');
  const corner = placeOnScreen(job, x!, y!);
  return { ...corner, w: w! * job.shot!.perPixel, h: h! * job.shot!.perPixel };
}
