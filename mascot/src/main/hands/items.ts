import type { Outcome } from '../native/types.ts';
import { realClick } from './click.ts';
import { CHANGED } from './limits.ts';
import type { Focus, Press } from './schema.ts';
import type { Result, Tools } from './types.ts';

const PRESSES_WELL: ReadonlySet<string | undefined> = new Set([
  'Button',
  'Link',
  'CheckBox',
  'RadioButton',
  'MenuItem',
  'Option',
  'PopUpButton',
  'MenuButton',
  'DisclosureTriangle',
  'Tab',
  'Switch',
  'Group',
  'Image',
  'Cell',
]);
const CELL_CLICKS = 2;
const TEXT_ROLES = new Set(['TextField', 'TextArea', 'SearchField', 'ComboBox']);

async function pressBehind({ ask, job }: Tools, n: number): Promise<Outcome | null> {
  const stopped = job.stopCheck();
  if (stopped) return stopped;
  const pressed = await ask('press', { n });
  return pressed.ok ? pressed : null;
}

interface CellClick {
  n: number;
  label: string;
  click: () => Result;
}

async function clickUntilTaken({ ask }: Tools, { n, label, click }: CellClick): Result {
  for (let tried = 0; tried < CELL_CLICKS; tried++) {
    const clicked = await click();
    if (!clicked.ok) return clicked;
    const cell = await ask('taken', { n });
    if (cell.ok || !cell.tells) return { ok: true };
  }
  return { error: `The cell “${label}” did not get selected.` };
}

export async function pressItem(tools: Tools, press: Press): Result {
  const { ask, job } = tools;
  const { n, role, count, right, label, agreed, place } = press;
  const at = await ask('where', { n });
  if (at.error) return { ...at };
  await job.pointer.go(at.x, at.y, 'press', label);
  const now = await ask('where', { n });
  if (now.error) return { ...now };
  if (now.label !== label) return { error: CHANGED };
  if (place === 'menu bar') return job.inFront(async () => job.check() || ask('barClick', { n }));
  if (PRESSES_WELL.has(role) && count === 1 && !right) {
    const pressed = await pressBehind(tools, n);
    if (pressed) return pressed;
  }
  if (place) return { error: `“${label}” in the ${place} could not be pressed.` };
  const { x, y } = now;
  const click = () => realClick(tools, { x, y, count, right, agreed: [label, ...agreed] });
  if (role !== 'Cell') return job.inFront(click);
  const choose = () => (count === 1 && !right ? clickUntilTaken(tools, { n, label, click }) : click());
  return job.inFront(choose, { usesMouse: true, stays: true });
}

interface Line {
  x: number;
  y: number;
  text: string;
}

const clickLine = (tools: Tools, { x, y, text }: Line, agreed: string[]) =>
  tools.job.inFront(() => realClick(tools, { x, y, count: 1, right: false, agreed: [text, ...agreed] }), {
    usesMouse: true,
    stays: true,
  });

export async function putCursorIn(tools: Tools, n: number): Result {
  const { line, error } = await tools.ask('focusField', { n });
  return line ? clickLine(tools, line, ['']) : { error: error || CHANGED };
}

export async function focusItem(tools: Tools, { n, label, agreed }: Focus): Result {
  const { ask, job } = tools;
  const at = await ask('where', { n });
  if (at.error) return { ...at };
  if (at.label !== label) return { error: CHANGED };
  if (at.secure) return { error: 'secure' };
  await job.pointer.go(at.x, at.y, 'press', label);
  const problem = await job.besideUser();
  if (problem) return problem;
  const focused = await ask('focusField', { n });
  if (focused.ok || focused.error) return focused;
  if (focused.line) return clickLine(tools, focused.line, [label, ...agreed]);
  if (TEXT_ROLES.has(at.role)) {
    job.softFocus = n;
    return { ok: true };
  }
  const { x, y } = at;
  return job.inFront(() => realClick(tools, { x, y, count: 1, right: false, agreed: [label, ...agreed] }));
}
