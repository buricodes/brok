import { z } from 'zod';
import type { NotchCall, NotchWrittenNotes } from '@shared/notch.ts';
import { askApp } from '../state/askApp.ts';
import { openApp } from '../state/actions.ts';
import { notch } from '../state/NotchStore.ts';
import { refreshNews } from '../news/refreshNews.ts';
import type { MeetingState } from './types.ts';

const MARKED_MS = 1400;
const GIVEN_MS = 4000;

const recapSchema = z.object({ text: z.string() });
const anything = z.unknown();

const change = (part: Partial<MeetingState>) =>
  notch.change({ meeting: { ...notch.state.meeting, ...part } });

async function attempt(job: () => Promise<unknown>) {
  try {
    await job();
    void refreshNews();
    return true;
  } catch (error) {
    notch.flash((error as Error).message);
    return false;
  }
}

export function takeNotes({ app, title }: NotchCall) {
  change({ now: null });
  void attempt(() => askApp('meet-start', { app, title }, anything));
}
export function notNow({ never = false } = {}) {
  change({ now: null });
  void attempt(() => askApp('meet-not-now', { never }, anything));
}
export function markMoment() {
  change({ isMarked: true });
  setTimeout(() => change({ isMarked: false }), MARKED_MS);
  void attempt(() => askApp('meet-mark', {}, anything));
}
export async function toggleRecap() {
  const { recap, isRecapping } = notch.state.meeting;
  if (recap || isRecapping) return change({ recap: '', isRecapping: false });
  change({ isRecapping: true });
  await attempt(async () => change({ recap: (await askApp('meet-catch-up', {}, recapSchema)).text }));
  change({ isRecapping: false });
}
export function stopNotes() {
  change({ now: { mode: 'writing' } });
  void attempt(() => askApp('meet-stop', {}, anything));
}
export function openNotes({ id }: NotchWrittenNotes) {
  change({ writtenUntil: 0 });
  openApp({ page: 'meeting', item: id });
}
export async function giveTask({ id, offer }: NotchWrittenNotes) {
  if (!offer) return;
  const { bot, botId, todo } = offer;
  change({ given: `${bot} is on it`, writtenUntil: Date.now() + GIVEN_MS });
  const wentWell = await attempt(() => askApp('meet-give', { id, todo, botId }, anything));
  if (!wentWell) change({ given: '' });
}
