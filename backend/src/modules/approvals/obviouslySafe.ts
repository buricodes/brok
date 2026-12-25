import os from 'node:os';
import { isOnOwnComputer, isOwnFile } from './ownWork.ts';
import { onlyReads } from './readingCommands.ts';
import { parts } from './rules/shell.ts';
import { namesKeyFile } from './secretPaths.ts';
import type { ToolInput } from './types.ts';

const READING_TOOLS = new Set([
  'Read',
  'Glob',
  'Grep',
  'LS',
  'WebSearch',
  'WebFetch',
  'TodoWrite',
  'NotebookRead',
  'ToolSearch',
  'ListMcpResourcesTool',
  'ReadMcpResourceTool',
]);
const READING_IN_CHROME =
  /^mcp__claude-in-chrome__(tabs_context_mcp|tabs_create_mcp|read_page|get_page_text|find|list_connected_browsers|select_browser|read_console_messages)$/;
const FILE_TOOLS = ['Write', 'Edit', 'MultiEdit'];
const SEVERAL_STEPS = /[;&\n\r]/;
const HOME_VARIABLE = /\$(HOME\b|\{HOME\})/g;

const isReadingTool = (tool: string) =>
  READING_TOOLS.has(tool) ||
  tool.startsWith('mcp__brok__') ||
  tool.startsWith('mcp__browser__') ||
  READING_IN_CHROME.test(tool);

function isReadingCommand(given: unknown) {
  const command = String(given || '')
    .trim()
    .replace(HOME_VARIABLE, os.homedir());
  if (SEVERAL_STEPS.test(command) || namesKeyFile(command)) return false;
  return !!parts(command)?.every(onlyReads);
}

const readsKeyFile = ({ file_path, path, glob }: ToolInput) =>
  [file_path, path, glob].some(name => namesKeyFile(String(name || '')));

export function obviouslySafe(agentId: string, tool: string, input: ToolInput) {
  if (isReadingTool(tool)) return !readsKeyFile(input);
  if (isOnOwnComputer(agentId, tool, input)) return true;
  if (FILE_TOOLS.includes(tool)) return isOwnFile(agentId, input);
  return tool === 'Bash' && isReadingCommand(input.command);
}
