import * as Brain from '../memory/index.ts';
import { Early } from '../mac/index.ts';
import * as Transcript from '../../lib/transcript.ts';
import type { Row, RowBody, StepDetail } from '../../types/data.ts';

interface Edit {
  old_string?: string;
  new_string?: string;
}
interface KnownInput extends Edit {
  command?: string;
  description?: string;
  file_path?: string;
  notebook_path?: string;
  path?: string;
  pattern?: string;
  prompt?: string;
  query?: string;
  url?: string;
  app?: string;
  tool?: string;
  content?: string;
  edits?: Edit[];
  steps?: { tool?: string; arguments?: { element?: string; url?: string } }[];
}

const EDIT_LENGTH = 600;
const TOOL_NAMES: Record<string, string> = {
  Bash: 'runCommand',
  Read: 'readFile',
  Write: 'writeFile',
  Edit: 'editFile',
  MultiEdit: 'editFile',
  Glob: 'findFiles',
  Grep: 'searchFiles',
  WebSearch: 'searchWeb',
  WebFetch: 'readWebPage',
  mcp__brok__read_link: 'readWebPage',
  Task: 'delegateTask',
  Agent: 'delegateTask',
  TodoWrite: 'updatePlan',
  NotebookEdit: 'editNotebook',
};
function toolName(name: string) {
  if (TOOL_NAMES[name]) return TOOL_NAMES[name];
  const found = name.match(/^mcp__[^_]+(?:_[^_]+)*?__(.+)$/);
  return (found ? found[1]! : name).replace(/[_-](\w)/g, (_, letter: string) => letter.toUpperCase());
}

const cut = (value: unknown, length: number) => String(value ?? '').slice(0, length);
const editIn = ({ old_string: before, new_string: after }: Edit) => ({
  old: cut(before, EDIT_LENGTH),
  new: cut(after, EDIT_LENGTH),
});
function editOf(name: string, input: KnownInput): StepDetail['edit'] {
  if (name === 'Edit' && (input.old_string || input.new_string)) return editIn(input);
  const [first] = (name === 'MultiEdit' && input.edits) || [];
  if (first) return { ...editIn(first), more: input.edits!.length - 1 };
  if (name === 'Write' && input.content) return { old: '', new: cut(input.content, EDIT_LENGTH) };
  return undefined;
}
function toolDetail(name: string, input: KnownInput = {}) {
  const { command, file_path: file, notebook_path: notebook, url, app, tool, query } = input;
  const edit = editOf(name, input);
  const detail: StepDetail = {
    ...(command ? { cmd: cut(command, 400) } : {}),
    ...(file || notebook ? { file: cut(file || notebook, 300) } : {}),
    ...(url ? { url: cut(url, 300) } : {}),
    ...(app ? { app: cut(app, 60), act: cut(tool, 80).replace(/[_-]+/g, ' ').trim() } : {}),
    ...(query ? { query: cut(query, 200) } : {}),
    ...(edit ? { edit } : {}),
  };
  return Object.keys(detail).length ? detail : undefined;
}
const wordsOfSteps = (steps: KnownInput['steps']) =>
  (Array.isArray(steps) ? steps : [])
    .map(
      step =>
        step?.arguments?.element || step?.arguments?.url || String(step?.tool ?? '').replace(/^browser_/, ''),
    )
    .join(', ')
    .replace(/_/g, ' ');
function toolSummary(input: KnownInput = {}) {
  const { app, tool, description, command, file_path: file, pattern, query, url, prompt } = input;
  const summary = app
    ? [app, String(tool || '').replace(/[_-]+/g, ' ')].filter(Boolean).join(': ')
    : description ||
      command ||
      file ||
      pattern ||
      query ||
      url ||
      prompt ||
      input.path ||
      wordsOfSteps(input.steps);
  return String(summary).split('\n')[0]!.slice(0, 200);
}

export function startStep(
  agentId: string,
  transcript: string,
  name: string,
  input: KnownInput,
  more: Partial<RowBody> = {},
) {
  Early.noteOtherWay(agentId, toolName(name));
  Brain.step(agentId, toolName(name), toolSummary(input), input?.command);
  return Transcript.append(transcript, {
    kind: 'tool-call',
    name: toolName(name),
    summary: toolSummary(input),
    ...more,
    status: 'pending',
    detail: toolDetail(name, input),
  });
}
export const endStep = (transcript: string, row: Row, ok: boolean, result: unknown) =>
  Transcript.update(transcript, row, {
    status: ok ? 'completed' : 'failed',
    result: String(result).slice(0, 4000),
    doneMs: Date.now(),
  });
