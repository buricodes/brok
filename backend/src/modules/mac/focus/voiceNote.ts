import { ago, snapshot } from './snapshot.ts';

const ANSWER_MS = 2500;
const LONGEST_TITLE = 160;
const LONGEST_SELECTION = 1500;

export async function voiceNote() {
  const seen = await snapshot({ timeoutMs: ANSWER_MS }).catch(() => null);
  if (!seen || seen.none || !seen.app) return '';
  const where = [
    `the app ${seen.app}`,
    seen.title && `window “${seen.title.slice(0, LONGEST_TITLE)}”`,
    seen.url && `web page ${seen.url}`,
  ]
    .filter(Boolean)
    .join(', ');
  const when = seen.inFront ? '' : ` (last used ${ago(seen.seenAt)})`;
  const selected = seen.selection
    ? ` They had this text selected: «${seen.selection.slice(0, LONGEST_SELECTION)}».`
    : '';
  return `[Brok system] When the user spoke they were using ${where}${when}.${selected} If they say this, here, what I'm looking at, or ask you to summarise, remember, save or download something, they mean that. Call look_here to read it in full.\n\n`;
}
