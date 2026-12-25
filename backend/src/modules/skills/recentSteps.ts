import { chatOf } from './repository.ts';

type ChatRow = ReturnType<typeof chatOf>[number];

const MOST_TASKS = 10;
const TASK_LENGTH = 300;
const SUMMARY_LENGTH = 200;
const WHAT_NEXT =
  'Now write the working path as a skill with save_skill: skip failed attempts and dead ends, keep the steps that worked, and note anything to check along the way.';

const isAsk = ({ kind, role }: ChatRow) => kind === 'message' && role === 'user';

function fromLastTasks(rows: ChatRow[], count: number) {
  const asks = rows.flatMap((row, index) => (isAsk(row) ? [index] : []));
  if (!asks.length) return rows;
  const last = rows.at(-1);
  const isAskingNow = !!last && isAsk(last);
  const first = Math.max(0, asks.length - count - (isAskingNow ? 1 : 0));
  return rows.slice(asks[first]);
}

function stepLine({ name, summary, status }: ChatRow, number: number) {
  const about = summary ? `: ${String(summary).slice(0, SUMMARY_LENGTH)}` : '';
  return `${number}. ${name}${about}${status === 'failed' ? ' (failed)' : ''}`;
}

function linesOf(rows: ChatRow[]) {
  let steps = 0;
  return rows.flatMap(row => {
    if (isAsk(row)) return [`\nTask: ${String(row.content).slice(0, TASK_LENGTH)}`];
    if (row.kind !== 'tool-call') return [];
    steps += 1;
    return [stepLine(row, steps)];
  });
}

function recall(agentId: string, { turns }: { turns?: unknown }) {
  const count = Math.max(1, Math.min(MOST_TASKS, Number(turns) || 1));
  const lines = linesOf(fromLastTasks(chatOf(agentId), count));
  return lines.length ? `${lines.join('\n')}\n\n${WHAT_NEXT}` : 'No recent steps found.';
}

export const TOOLS = [
  {
    name: 'recall_steps',
    description:
      'List the exact steps (tools used, with their inputs and whether they worked) from your recent work, so you can turn a job you just did into a skill with save_skill and repeat it reliably next time. Use it when the user says "save how you did that", "remember these steps" or "do it the same way every time".',
    inputSchema: {
      type: 'object',
      properties: {
        turns: { type: 'number', description: 'How many of your recent tasks to include, default 1' },
      },
    },
    run: recall,
  },
];
