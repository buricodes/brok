import { db } from './store.mjs';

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
    run: (a, x) => {
      const rows = (db.transcripts[a] ?? []).map(r => r.body);
      const starts = rows
        .map((b, i) => (b.kind === 'message' && b.role === 'user' ? i : -1))
        .filter(i => i >= 0);
      const n = Math.max(1, Math.min(10, Number(x.turns) || 1));
      const from = starts.length
        ? starts[
            Math.max(
              0,
              starts.length - n - (rows.at(-1)?.kind === 'message' && rows.at(-1)?.role === 'user' ? 1 : 0),
            )
          ]
        : 0;
      const out = [];
      for (const b of rows.slice(from)) {
        if (b.kind === 'message' && b.role === 'user') out.push(`\nTask: ${String(b.content).slice(0, 300)}`);
        else if (b.kind === 'tool-call')
          out.push(
            `${out.filter(l => !l.startsWith('\n')).length + 1}. ${b.name}${b.summary ? `: ${String(b.summary).slice(0, 200)}` : ''}${b.status === 'failed' ? ' (failed)' : ''}`,
          );
      }
      return out.length
        ? out.join('\n') +
            '\n\nNow write the working path as a skill with save_skill: skip failed attempts and dead ends, keep the steps that worked, and note anything to check along the way.'
        : 'No recent steps found.';
    },
  },
];
