import type { ServerResponse } from 'node:http';
import path from 'node:path';
import { foldersIn } from '../../lib/secrets/index.ts';
import { noteLinksIn, notePrivateFiles, refusalOf } from '../approvals/index.ts';
import type { ToolInput } from '../approvals/index.ts';
import { cleanFor } from './clean.ts';

interface Looked {
  hook_event_name?: string;
  tool_name?: string;
  tool_input?: ToolInput;
  tool_response?: unknown;
  cwd?: string;
}

const ENDING = '/look';
const SECONDS = 30;
const CLEANED_ALREADY = /^mcp__(brok|browser)__/;
const FILES_AND_COMMANDS = 'Bash|Read|Write|Edit|MultiEdit|NotebookEdit|NotebookRead|Glob|Grep|LS';

export const isLookPath = (address: string) => address.endsWith(ENDING);
export const botTokenIn = (address: string) => address.slice(0, -ENDING.length);

export function hooksFor(botAddress: string) {
  const look = { type: 'http', url: botAddress + ENDING, timeout: SECONDS, onFailure: 'block' };
  return {
    PreToolUse: [{ matcher: FILES_AND_COMMANDS, hooks: [look] }],
    PostToolUse: [{ matcher: '*', hooks: [look] }],
  };
}

function foldersOf({ cwd = '/', tool_input: input = {} }: Looked) {
  const { command, file_path: file, notebook_path: notebook, path: place } = input;
  const named = [file, notebook, place].flatMap(given => (typeof given === 'string' ? given : []));
  const near = named.flatMap(given => {
    const full = path.resolve(cwd, given);
    return [full, path.dirname(full)];
  });
  return [...near, ...foldersIn(String(command || ''), cwd)];
}

function beforeTool(agentId: string, { tool_name: tool = '', tool_input: input = {} }: Looked) {
  notePrivateFiles(agentId, tool, input);
  const why = refusalOf({ agentId, tool, input, app: null });
  if (!why) return {};
  return {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: why,
    },
  };
}

function afterTool(agentId: string, looked: Looked) {
  const { tool_name: tool = '', tool_response: result } = looked;
  if (CLEANED_ALREADY.test(tool)) return {};
  if (tool === 'WebSearch' || tool === 'WebFetch') noteLinksIn(agentId, JSON.stringify(result ?? ''));
  const cleaned = cleanFor(agentId, result, foldersOf(looked));
  if (JSON.stringify(cleaned) === JSON.stringify(result)) return {};
  return { hookSpecificOutput: { hookEventName: 'PostToolUse', updatedToolOutput: cleaned } };
}

export function answerLook(agentId: string, res: ServerResponse, body: Buffer) {
  const looked = JSON.parse(body.toString()) as Looked;
  const answer =
    looked.hook_event_name === 'PreToolUse' ? beforeTool(agentId, looked) : afterTool(agentId, looked);
  res.writeHead(200, { 'content-type': 'application/json' });
  res.end(JSON.stringify(answer));
}
