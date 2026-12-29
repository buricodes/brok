import os from 'node:os';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { db, now, save } from '../../lib/store.ts';
import { askIfRisky } from './askIfRisky.ts';
import { runsEverything } from './modes.ts';
import { pathsIn } from './secretCommands.ts';
import { agreeTo, hostOf, isKnownSite, isLocal, mayOpen, urlOf } from './sites.ts';
import { taskOf } from './tasks.ts';
import type { AskRequest, ToolInput } from './types.ts';

const HOUR = 3_600_000;
const REMEMBERED_FOR = 24 * HOUR;
const SAVE_AGAIN_AFTER = 60_000;
const PRIVATE_TOOLS = new Set([
  'read_email',
  'open_email',
  'read_imessages',
  'calendar_events',
  'reminders',
  'find_contact',
  'search_notes',
  'read_note',
  'read_google',
  'use_app',
  'my_day',
  'my_meetings',
  'meeting_seat',
  'earlier_talks',
  'find_seen',
  'phone_screen',
  'look_here',
  'see_screen',
  'use_mac',
  'ask_for_mac_step',
]);
const PRIVATE_FOLDERS = ['Documents', 'Desktop', 'Downloads', 'Pictures', 'Movies', 'Library'];
const PICTURE = /\.(png|jpe?g|gif|webp|heic|svg)$/i;
const READS_FILES = ['Read', 'Grep', 'Glob', 'NotebookRead'];
const LINKS = /https?:\/\/[^\s"'<>\\)\]}|;]+/g;
const SENDS_WITHOUT_LINK = /\b(curl|wget|nc|ncat|ssh|scp|sftp|telnet)\s|\/dev\/tcp\/|\bsocket\b/;
const LEAVES_PAGE =
  /\bfetch\b|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\blocation(\.href)?\s*=[^=]|\blocation\.(assign|replace)|window\.open|\.(src|action)\s*=[^=]|\bimport\s*\(/;

const isIn = (folder: string, file: string) => file.toLowerCase().startsWith(folder.toLowerCase() + path.sep);

function isPrivateFile(file: string) {
  if (isIn(path.join(Platform.DATA, 'uploads'), file)) return !PICTURE.test(file);
  if (isIn(Platform.DATA, file)) return false;
  return PRIVATE_FOLDERS.some(name => isIn(path.join(os.homedir(), name), file));
}

export function notePrivate(agentId: string) {
  const agent = db.agents[agentId];
  if (!agent || now() - (agent.privateAt ?? 0) < SAVE_AGAIN_AFTER) return;
  agent.privateAt = now();
  save();
}
export function notePrivateTool(agentId: string, tool: string) {
  if (PRIVATE_TOOLS.has(tool)) notePrivate(agentId);
}
export function notePrivateFiles(agentId: string, tool: string, input: ToolInput) {
  const named = READS_FILES.includes(tool) ? [input.file_path, input.notebook_path, input.path] : [];
  const command = tool === 'Bash' ? input.command : named.map(name => (name ? `"${name}"` : '')).join(' ');
  if (command && pathsIn(agentId, String(command)).some(isPrivateFile)) notePrivate(agentId);
}
export const isNearPrivate = (agentId: string) =>
  now() - (db.agents[agentId]?.privateAt ?? 0) < REMEMBERED_FOR && !runsEverything(agentId);

const CONCERN =
  'the Bot has read something private of the user (email, messages, files) and this may send it to an outside site. Allow it when it carries nothing private, such as a normal page, a search or a download, or when the user asked for exactly this. Ask when names, numbers, addresses, messages, file contents, keys or passwords of the user would go out.';
const WHY = 'It has read something private of yours, and this site is new to it.';
const openSite = (link: unknown): AskRequest => {
  const host = hostOf(link);
  return {
    command: String(urlOf(link)?.href ?? link),
    summary: `Open ${host}, a new site`,
    reason: `Open ${host}? ${WHY}`,
    key: `open:${host}`,
    what: `open pages on ${host}`,
  };
};
const goOnline = (command: string, summary: string): AskRequest => ({
  command,
  summary,
  reason: `${summary}? It has read something private of yours, and this could send it out.`,
});

function questionFor(agentId: string, tool: string, input: ToolInput) {
  const isNew = (link: unknown) => !mayOpen(agentId, link, taskOf(agentId));
  if (tool === 'Bash') {
    const command = String(input.command || '');
    const links = command.match(LINKS) ?? [];
    const link = links.find(isNew);
    if (link) return openSite(link);
    const isOnline = !links.length && SENDS_WITHOUT_LINK.test(command);
    return isOnline ? goOnline(command, 'Run a command that goes online') : null;
  }
  if (/browser_evaluate$/.test(tool)) {
    const script = String(input.function || '');
    return LEAVES_PAGE.test(script) ? goOnline(script, 'Run a page script that goes online') : null;
  }
  const opens = tool === 'WebFetch' || /browser_(navigate|tabs)$/.test(tool);
  return opens && input.url && isNew(input.url) ? openSite(input.url) : null;
}

export async function mayLeave(agentId: string, tool: string, input: ToolInput) {
  const question = isNearPrivate(agentId) ? questionFor(agentId, tool, input) : null;
  if (!question) return null;
  const isAllowed = await askIfRisky({ agentId, tool, input, concern: CONCERN }, question);
  if (isAllowed && question.key) agreeTo(agentId, question.key.slice('open:'.length));
  return isAllowed;
}

export async function mayWriteOn(agentId: string, address: string, tool: string, input: ToolInput) {
  if (isLocal(address) || !isNearPrivate(agentId)) return true;
  if (isKnownSite(agentId, address, taskOf(agentId))) return true;
  const host = hostOf(address);
  const doing = {
    agentId,
    tool: `mcp__browser__${tool}`,
    input: { ...input, page: address },
    concern: CONCERN,
  };
  const isAllowed = await askIfRisky(doing, {
    command: `Write on ${host}`,
    summary: `Write on ${host}, a new site`,
    reason: `Write something on ${host}? ${WHY}`,
    key: `open:${host}`,
    what: `open pages and write on ${host}`,
  });
  if (isAllowed) agreeTo(agentId, host);
  return isAllowed;
}
