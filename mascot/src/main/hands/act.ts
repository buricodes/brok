import { readAs } from '../lib/read.ts';
import { realClick, realDrag, scroll } from './click.ts';
import { findText } from './find.ts';
import { SOMETHING_ELSE } from './glimpse.ts';
import { focusItem, pressItem } from './items.ts';
import { CHANGED, OFF_LIMITS } from './limits.ts';
import { openTarget } from './open.ts';
import { placeWindow, quitApp } from './place.ts';
import * as Step from './schema.ts';
import { pressKeys, typeText } from './typeText.ts';
import { noteBefore } from './see.ts';
import type { Result, Tools } from './types.ts';
import { waitForChange } from './waitForChange.ts';

const LONGEST_WAIT_MS = 6000;
const USUAL_WAIT_MS = 500;
const PLACES_WINDOWS = /^(window|fenster|fenêtre|ventana|finestra|venster)$/i;
const NAMES_ITS_APP = new Set(['open', 'place', 'quit']);
const STAYS_IN_FRONT = new Set(['key', 'type', 'click', 'drag', 'wait']);
const STAYS = { usesMouse: true, stays: true };
const ANSWERS_LATER = new Set(['press', 'menu']);
const RETURN = /^(return|enter)$/i;
const KEEPS_FOCUS = new Set(['type', 'focus']);

type Action = (tools: Tools, given: unknown) => Result;

const actions: Record<string, Action> = {
  press: (tools, given) => pressItem(tools, readAs(Step.pressSchema, given)),
  focus: (tools, given) => focusItem(tools, readAs(Step.focusSchema, given)),
  find: (tools, given) => findText(tools, readAs(Step.findSchema, given)),
  open(tools, given) {
    tools.job.lastGlimpse = SOMETHING_ELSE;
    return openTarget(tools, readAs(Step.openSchema, given));
  },
  place: (tools, given) => placeWindow(tools, readAs(Step.placeSchema, given)),
  quit: (tools, given) => quitApp(tools, readAs(Step.quitSchema, given)),
  type: (tools, given) => typeText(tools, readAs(Step.typeSchema, given)),
  key: (tools, given) => pressKeys(tools, readAs(Step.keySchema, given)),
  scroll(tools, given) {
    const asked = readAs(Step.scrollSchema, given);
    void tools.job.pointer.go(asked.x, asked.y, 'move');
    return scroll(tools, asked);
  },
  click(tools, given) {
    const click = readAs(Step.clickSchema, given);
    void tools.job.pointer.go(click.x, click.y, 'press', click.agreed[0]);
    return tools.job.inFront(() => realClick(tools, click), STAYS);
  },
  drag(tools, given) {
    const drag = readAs(Step.dragSchema, given);
    void tools.job.pointer.go(drag.x, drag.y, 'press');
    const work = async () => {
      void tools.job.pointer.go(drag.toX, drag.toY, 'move');
      return realDrag(tools, drag);
    };
    return tools.job.inFront(work, STAYS);
  },
  async menu({ ask, job, ownWindow }, given) {
    const { path } = readAs(Step.menuSchema, given);
    const choose = async () => (await job.ready()) || ask('menu', { pid: job.workingIn.pid, path });
    const result = await job.inFront(choose);
    if (!result.error && PLACES_WINDOWS.test(path[0] || '')) await ownWindow.notePlaced(job.workingIn);
    return result;
  },
  async point({ job }, given) {
    const { x, y, label } = readAs(Step.pointSchema, given);
    await job.pointer.go(x, y, 'explain', label);
    return { ok: true };
  },
  wait(tools, given) {
    const { ms } = readAs(Step.waitSchema, given);
    return waitForChange(tools, Math.min(LONGEST_WAIT_MS, Number(ms) || USUAL_WAIT_MS));
  },
};

export async function act(tools: Tools, given: unknown): Result {
  const { job } = tools;
  const stopped = job.stopCheck();
  if (stopped) return stopped;
  const { kind, pid, ...step } = readAs(Step.actSchema, given);
  const needsMouseThere = kind === 'press' && job.isHovering;
  if (!STAYS_IN_FRONT.has(kind) && step.role !== 'Cell' && !needsMouseThere) await job.handBack();
  if (!KEEPS_FOCUS.has(kind)) job.softFocus = null;
  if (!NAMES_ITS_APP.has(kind) && OFF_LIMITS.has(job.app?.bundleId))
    return { error: 'That app holds passwords and is off limits.' };
  const current = job.currentApp();
  if (!NAMES_ITS_APP.has(kind) && (!current || current.pid !== pid)) return { error: CHANGED };
  const action = Object.hasOwn(actions, kind) ? actions[kind] : undefined;
  if (!action) return { error: `Unknown step ${kind}.` };
  if (ANSWERS_LATER.has(kind) || (kind === 'key' && RETURN.test(String(step.keys)))) await noteBefore(tools);
  const result = await action(tools, step);
  if (kind !== 'press' && kind !== 'wait') job.hasClicked = kind === 'click' && !!result.ok;
  return result;
}
