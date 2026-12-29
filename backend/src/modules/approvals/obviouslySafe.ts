import os from 'node:os';
import { isFromBots, isOnOwnComputer, isOwnFile } from './ownWork.ts';
import { onlyReads } from './readingCommands.ts';
import { parts } from './rules/shell.ts';
import { reachesPersonal } from './secretCommands.ts';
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
const LONGEST_DETAILS = 800;
const SENDS_FROM_PAGE =
  /\bfetch\b|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bnew\s+Image\b|\.submit\s*\(|requestSubmit|\bimport\s*\(/;
const PERSONAL = /\/Library\/(Messages|Mail|Safari|Calendars|HomeKit)\b|\/\.\w*_history\b|\/History\.db\b/i;
const HIDDEN_WILDCARD = /(^|[\s/])\.[^\s/]*[*?[]/;
const FILE_TOOLS = ['Write', 'Edit', 'MultiEdit'];
const SEVERAL_STEPS = /[;&\n\r]/;
const HOME_VARIABLE = /\$(HOME\b|\{HOME\})/g;

const isReadingTool = (tool: string) =>
  READING_TOOLS.has(tool) ||
  tool.startsWith('mcp__brok__') ||
  tool.startsWith('mcp__browser__') ||
  READING_IN_CHROME.test(tool);

function isReadingCommand(agentId: string, given: unknown) {
  const command = String(given || '')
    .trim()
    .replace(HOME_VARIABLE, os.homedir());
  if (SEVERAL_STEPS.test(command) || namesKeyFile(command)) return false;
  if (PERSONAL.test(command) || HIDDEN_WILDCARD.test(command) || reachesPersonal(agentId, command))
    return false;
  return !!parts(command)?.every(onlyReads);
}

const readsKeyFile = ({ file_path, path, glob }: ToolInput) =>
  [file_path, path, glob].some(name => namesKeyFile(String(name || '')));

const readsPersonal = ({ file_path, path }: ToolInput) =>
  [file_path, path].some(name => PERSONAL.test(String(name || '')));

const IN_THE_COMPUTER = /^\/home\/box\/(library|downloads)\/(?!.*\.\.)/i;
const uploadsOtherFiles = (agentId: string, { paths }: ToolInput) =>
  ![paths].flat().every(file => IN_THE_COMPUTER.test(String(file)) || isFromBots(agentId, file));

function mayCarryDataOut(agentId: string, tool: string, input: ToolInput) {
  if (/browser_file_upload$/.test(tool)) return !!input.paths && uploadsOtherFiles(agentId, input);
  if (/browser_evaluate$/.test(tool)) return SENDS_FROM_PAGE.test(JSON.stringify(input));
  if (tool !== 'WebFetch' && !/browser_navigate$/.test(tool)) return false;
  const [, details = ''] = String(input.url || '').split(/[?#](.*)/s);
  return details.length > LONGEST_DETAILS;
}

export function obviouslySafe(agentId: string, tool: string, input: ToolInput) {
  if (isReadingTool(tool))
    return !readsKeyFile(input) && !readsPersonal(input) && !mayCarryDataOut(agentId, tool, input);
  if (isOnOwnComputer(agentId, tool, input)) return true;
  if (FILE_TOOLS.includes(tool)) return isOwnFile(agentId, input);
  return tool === 'Bash' && isReadingCommand(agentId, input.command);
}
