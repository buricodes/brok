import type { McpAnswer } from '../../lib/mcpServer.ts';
import { lineOf, type SeenPage } from './page.ts';
import type { BrowserTool, Given, Step } from './types.ts';

const MOST_STEPS = 12;
const REF = /^(f\d+)?e\d+$/;
export const IN_STEPS = [
  'browser_click',
  'browser_type',
  'browser_fill_form',
  'browser_select_option',
  'browser_press_key',
  'browser_hover',
  'browser_wait_for',
  'browser_navigate',
  'browser_mouse_move_xy',
  'browser_mouse_wheel',
];

export const STEPS_TOOL: BrowserTool = {
  name: 'browser_steps',
  description:
    'Do several browser steps one after the other in a single call, and get the page as it is after the last one. Use it whenever you already know the next steps, such as filling in fields and pressing a button, or scrolling a few times. Targets are the refs from the last page you got. It stops at the first step that fails, or when a target is no longer what it was, and says how far it came. Keep a step that sends, buys or deletes something out of it and do that one by itself.',
  inputSchema: {
    type: 'object',
    required: ['steps'],
    properties: {
      steps: {
        type: 'array',
        minItems: 1,
        maxItems: MOST_STEPS,
        items: {
          type: 'object',
          required: ['tool', 'arguments'],
          properties: {
            tool: { type: 'string', enum: IN_STEPS },
            arguments: { type: 'object', description: 'What that tool takes when it is called by itself' },
          },
        },
      },
    },
  },
};

export function stepsIn({ steps }: Given): Step[] {
  if (!Array.isArray(steps) || !steps.length) throw new Error('Pass the steps as a list.');
  if (steps.length > MOST_STEPS) throw new Error(`At most ${MOST_STEPS} steps at a time.`);
  return steps.map(step => {
    const { tool: name, arguments: given } = (step ?? {}) as { tool?: unknown; arguments?: unknown };
    const tool = String(name ?? '').replace(/^mcp__browser__/, '');
    if (!IN_STEPS.includes(tool))
      throw new Error(`${tool || 'A step without a tool'} cannot be one of the steps.`);
    return { tool, given: given && typeof given === 'object' ? (given as Given) : {} };
  });
}

function refsIn(given: Given): string[] {
  const fields = Array.isArray(given.fields) ? (given.fields as Given[]) : [];
  return [given, ...fields].map(({ target }) => String(target ?? '')).filter(target => REF.test(target));
}

function movedOn(step: Step, first: string | null, now: string | null) {
  if (!first || !now) return refsIn(step.given).length > 0;
  return refsIn(step.given).some(ref => {
    const line = lineOf(first, ref);
    return !line || line !== lineOf(now, ref);
  });
}

function stopped({ answer }: SeenPage, done: number, all: number, why: string): McpAnswer {
  const note = `${done} of ${all} steps are done. ${why} Look at the page, then go on from there.`;
  return { ...answer, content: [{ type: 'text', text: note }, ...answer.content] };
}

interface Doing {
  steps: Step[];
  seen: string | null;
  look: () => Promise<SeenPage>;
  run: (step: Step) => Promise<SeenPage>;
}

export async function doSteps({ steps, seen, look, run }: Doing): Promise<McpAnswer> {
  let last = null as SeenPage | null;
  for (const [place, step] of steps.entries()) {
    const now = last ? last.page : seen;
    if (place && movedOn(step, seen, now))
      return stopped(last!.page ? last! : await look(), place, steps.length, 'Then the page changed.');
    last = { ...(await run(step)) };
    if (last.answer.isError)
      return stopped(last, place, steps.length, `Step ${place + 1}, ${step.tool}, did not work.`);
    last.page ??= now;
  }
  return last!.answer;
}
