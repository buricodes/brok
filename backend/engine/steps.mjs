import * as Brain from '../brain.mjs';
import * as Transcript from '../transcript.mjs';

const TOOL_NAMES = {
  Bash: 'runCommand',
  Read: 'readFile',
  Write: 'writeFile',
  Edit: 'editFile',
  MultiEdit: 'editFile',
  Glob: 'findFiles',
  Grep: 'searchFiles',
  WebSearch: 'searchWeb',
  WebFetch: 'readWebPage',
  Task: 'delegateTask',
  Agent: 'delegateTask',
  TodoWrite: 'updatePlan',
  NotebookEdit: 'editNotebook',
};
function toolName(n) {
  if (TOOL_NAMES[n]) return TOOL_NAMES[n];
  const m = n.match(/^mcp__[^_]+(?:_[^_]+)*?__(.+)$/);
  return (m ? m[1] : n).replace(/[_-](\w)/g, (_, c) => c.toUpperCase());
}
function toolDetail(n, i = {}) {
  const cut = (v, n) => String(v ?? '').slice(0, n);
  const d = {};
  if (i.command) d.cmd = cut(i.command, 400);
  if (i.file_path || i.notebook_path) d.file = cut(i.file_path || i.notebook_path, 300);
  if (i.url) d.url = cut(i.url, 300);
  if (i.app) {
    d.app = cut(i.app, 60);
    d.act = cut(i.tool, 80).replace(/[_-]+/g, ' ').trim();
  }
  if (i.query) d.query = cut(i.query, 200);
  if (n === 'Edit' && (i.old_string || i.new_string))
    d.edit = { old: cut(i.old_string, 600), new: cut(i.new_string, 600) };
  if (n === 'MultiEdit' && i.edits?.[0])
    d.edit = {
      old: cut(i.edits[0].old_string, 600),
      new: cut(i.edits[0].new_string, 600),
      more: i.edits.length - 1,
    };
  if (n === 'Write' && i.content) d.edit = { old: '', new: cut(i.content, 600) };
  return Object.keys(d).length ? d : undefined;
}
function toolSummary(n, i = {}) {
  const v = i.app
    ? [i.app, String(i.tool || '').replace(/[_-]+/g, ' ')].filter(Boolean).join(': ')
    : i.description || i.command || i.file_path || i.pattern || i.query || i.url || i.prompt || i.path || '';
  return String(v).split('\n')[0].slice(0, 200);
}

export function startStep(agentId, transcript, name, input, more = {}) {
  Brain.step(agentId, toolName(name), toolSummary(name, input), input?.command);
  return Transcript.append(transcript, {
    kind: 'tool-call',
    name: toolName(name),
    summary: toolSummary(name, input),
    ...more,
    status: 'pending',
    detail: toolDetail(name, input),
  });
}
export const endStep = (transcript, row, ok, result) =>
  Transcript.update(transcript, row, {
    status: ok ? 'completed' : 'failed',
    result: String(result).slice(0, 4000),
    doneMs: Date.now(),
  });
