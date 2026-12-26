import { readAs } from '../lib/read.ts';
import { wait } from '../lib/wait.ts';
import { realClick, realDrag, scroll } from './click.ts';
import { findText } from './find.ts';
import { focusItem, pressItem } from './items.ts';
import { CHANGED, OFF_LIMITS } from './limits.ts';
import { openTarget } from './open.ts';
import * as Step from './schema.ts';
import { pressKeys, typeText } from './typeText.ts';
import type { Result, Tools } from './types.ts';

const LONGEST_WAIT_MS = 6000;
const USUAL_WAIT_MS = 500;
const KEEPS_FOCUS = new Set(['type', 'focus']);

type Action = (tools: Tools, given: unknown) => Result;

const actions: Record<string, Action> = {
  press: (tools, given) => pressItem(tools, readAs(Step.pressSchema, given)),
  focus: (tools, given) => focusItem(tools, readAs(Step.focusSchema, given)),
  find: (tools, given) => findText(tools, readAs(Step.findSchema, given)),
  open: (tools, given) => openTarget(tools, readAs(Step.openSchema, given)),
  type: (tools, given) => typeText(tools, readAs(Step.typeSchema, given)),
  key: (tools, given) => pressKeys(tools, readAs(Step.keySchema, given)),
  scroll: (tools, given) => scroll(tools, readAs(Step.scrollSchema, given)),
  click(tools, given) {
    const click = readAs(Step.clickSchema, given);
    return tools.job.inFront(() => realClick(tools, click));
  },
  drag(tools, given) {
    const drag = readAs(Step.dragSchema, given);
    return tools.job.inFront(() => realDrag(tools, drag));
  },
  menu({ ask, job }, given) {
    const { path } = readAs(Step.menuSchema, given);
    return job.inFront(async () => (await job.ready()) || ask('menu', { pid: job.workingIn.pid, path }));
  },
  async point({ job }, given) {
    const { x, y, label } = readAs(Step.pointSchema, given);
    await job.point(x, y, label, true);
    return { ok: true };
  },
  async wait(_tools, given) {
    const { ms } = readAs(Step.waitSchema, given);
    await wait(Math.min(LONGEST_WAIT_MS, Number(ms) || USUAL_WAIT_MS));
    return { ok: true };
  },
};

export async function act(tools: Tools, given: unknown): Result {
  const { job } = tools;
  const stopped = job.stopCheck();
  if (stopped) return stopped;
  const { kind, pid, ...step } = readAs(Step.actSchema, given);
  if (!KEEPS_FOCUS.has(kind)) job.softFocus = null;
  if (kind !== 'open' && OFF_LIMITS.has(job.app?.bundleId))
    return { error: 'That app holds passwords and is off limits.' };
  if (kind !== 'open' && job.currentApp()?.pid !== pid) return { error: CHANGED };
  const action = Object.hasOwn(actions, kind) ? actions[kind] : undefined;
  return action ? action(tools, step) : { error: `Unknown step ${kind}.` };
}
