import type { Outcome } from '../native/types.ts';
import { BUSY } from './limits.ts';
import type { Click, Drag, Scroll } from './schema.ts';
import type { Result, Tools } from './types.ts';

export function isUnderPanel({ panelRect }: Tools, x: number, y: number) {
  const panel = panelRect();
  if (!panel) return false;
  return x >= panel.x && x <= panel.x + panel.width && y >= panel.y && y <= panel.y + panel.height;
}

const cutShort = (result: Outcome, what: string): Outcome =>
  result.cut ? { error: `${what}. ${BUSY}`, cut: true } : result;

async function whyNotHere(tools: Tools, { x, y, agreed }: Pick<Click, 'x' | 'y' | 'agreed'>) {
  if (isUnderPanel(tools, x, y))
    return { error: "Brok's own notch covers that spot. Scroll or move the window first." };
  const at = await tools.ask('at', { x, y });
  if (at.own) return { error: "That is Brok's own window, which is off limits." };
  if (at.pid !== tools.job.workingIn.pid) return { error: 'Another window covers that spot.' };
  if (!agreed.includes(at.label || '')) return { covered: { role: at.role, label: at.label || '' } };
  return null;
}

async function whyNot(tools: Tools, spot: Pick<Click, 'x' | 'y' | 'agreed'>): Promise<Outcome | null> {
  const { job } = tools;
  return (await job.ready()) || (await whyNotHere(tools, spot)) || (await job.ready());
}

export async function realClick(tools: Tools, click: Click): Result {
  const { x, y, count, right } = click;
  const problem = await whyNot(tools, click);
  if (problem) return problem;
  tools.job.lastClick = { x, y };
  return tools.ask('click', { x, y, count, right });
}

export async function realDrag(tools: Tools, drag: Drag): Result {
  const { x, y, toX, toY } = drag;
  if (isUnderPanel(tools, toX, toY)) return { error: "Brok's own notch covers that spot." };
  const unready = await tools.job.ready();
  if (unready) return unready;
  const end = await tools.ask('at', { x: toX, y: toY });
  if (end.own || end.pid !== tools.job.workingIn.pid)
    return { error: 'Another window covers the place to drop it.' };
  const problem = await whyNot(tools, drag);
  return problem || cutShort(await tools.ask('drag', { x, y, toX, toY }), 'The drag was cut short');
}

async function scrollInFront(tools: Tools, { x, y, dy }: Scroll): Result {
  if (isUnderPanel(tools, x, y)) return { error: 'Scroll somewhere lower.' };
  const problem = await tools.job.ready();
  if (problem) return problem;
  if ((await tools.ask('at', { x, y })).pid !== tools.job.workingIn.pid)
    return { error: 'Another window covers that spot.' };
  return cutShort(await tools.ask('scroll', { x, y, dy }), 'The scroll was cut short');
}

export async function scroll(tools: Tools, given: Scroll): Result {
  const { ask, job } = tools;
  const stopped = job.stopCheck();
  if (stopped) return stopped;
  const result = await ask('scrollIn', { pid: job.workingIn.pid, ...given });
  return result.error ? job.inFront(() => scrollInFront(tools, given), { usesMouse: true }) : result;
}
