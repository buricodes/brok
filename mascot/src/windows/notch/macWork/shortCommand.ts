import { z } from 'zod';
import { controlNamedIn, shortCommandIn, type ShortCommand } from '@shared/shortCommands.ts';
import { notch } from '../state/NotchStore.ts';
import { ask } from '../state/post.ts';
import { dropEarly } from './startEarly.ts';

const LONGEST_MS = 8000;
const DONE: Record<ShortCommand, string> = {
  down: 'Down',
  up: 'Up',
  next: 'Next',
  previous: 'Previous',
  back: 'Back',
  forward: 'Forward',
  more: 'More',
  top: 'Top',
  bottom: 'Bottom',
  newTab: 'New tab',
  nextTab: 'Next tab',
  previousTab: 'Previous tab',
  reopenTab: 'Tab is back',
  zoomIn: 'Bigger',
  zoomOut: 'Smaller',
  zoomReset: 'Normal size',
};
const answerSchema = z.object({ ok: z.boolean() });

export const canBeShort = (said: string) =>
  !notch.state.news.mac && !!(shortCommandIn(said) || controlNamedIn(said));

export async function runShortCommand(said: string) {
  const command = shortCommandIn(said);
  if (!command && !controlNamedIn(said)) return false;
  dropEarly();
  const options = { signal: AbortSignal.timeout(LONGEST_MS) };
  const { ok } = await ask('/brok/mac/short', { said }, answerSchema, options).catch(() => ({ ok: false }));
  if (ok) notch.flash(command ? DONE[command] : 'Pressed');
  return ok;
}
