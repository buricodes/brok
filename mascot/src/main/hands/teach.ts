import type { z } from 'zod';
import { wait } from '../lib/wait.ts';
import type { Frame, Point } from '../native/types.ts';
import type { teachSchema } from './schema.ts';
import type { HandsNeeds, Tools } from './types.ts';

const TEACH_MS = 120_000;
const SLACK = 10;
const CHECK_EVERY_MS = 120;
const LEFT_FOR_CLICK_MS = 400;

const isInside = ({ x, y, w, h }: Frame, at: Point) =>
  at.x >= x - SLACK && at.x <= x + w + SLACK && at.y >= y - SLACK && at.y <= y + h + SLACK;

async function nextClick({ askNow, job }: Tools, before: number) {
  const until = Date.now() + TEACH_MS;
  while (Date.now() < until) {
    const stopped = job.interruption();
    if (stopped) return { stopped };
    const { click } = askNow('touched');
    if (click.seq !== before) return { click };
    await wait(CHECK_EVERY_MS);
  }
  return { timeout: true };
}

export async function teach(
  tools: Tools,
  mark: HandsNeeds['mark'],
  { label, ...frame }: z.output<typeof teachSchema>,
) {
  const before = tools.askNow('touched').click.seq;
  mark({ add: [{ kind: 'ring', ...frame, text: label }], replace: true, forMs: TEACH_MS });
  try {
    const { click, ...other } = await nextClick(tools, before);
    if (!click) return other;
    if (isInside(frame, click)) return { ok: true };
    return { elsewhere: { x: Math.round(click.x), y: Math.round(click.y) } };
  } finally {
    mark({ clear: true });
    await wait(LEFT_FOR_CLICK_MS);
    tools.askNow('touched', { reset: true });
  }
}
