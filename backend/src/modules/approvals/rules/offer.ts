import path from 'node:path';
import { commandOf, isHarmless, isRisky, isUnclear } from './commands.ts';
import { changesFiles, fileOf, fromHome, isWideFolder, runsByItself } from './files.ts';
import { LEVELS } from './levels.ts';
import { parts } from './shell.ts';
import { commandInWords, shorten, spaced, toolInWords } from './wording.ts';
import type { Level, Offer, OfferedRule, ToolInput } from '../types.ts';

const STEPS_AT_MOST = 4;
const NOTE_LENGTH = 90;
const FOLDER_LENGTH = 60;
const FILE_LENGTH = 50;
const NEVER_FREE: Level[] = ['ask', 'never'];

function offerInWords(description: unknown): Offer | null {
  const note = shorten(description, NOTE_LENGTH).replace(/[.!]+$/, '');
  if (!note) return null;
  const text = note.charAt(0).toLowerCase() + note.slice(1);
  return { what: [{ text, m: { words: true, groups: ['commands'], reads: false } }], how: LEVELS };
}

function joined(texts: string[]) {
  const last = texts.at(-1)!;
  return texts.length > 1 ? `${texts.slice(0, -1).join(', ')} and ${last}` : last;
}
const uniqueCommands = (steps: string[][]) => [
  ...new Map(steps.map(commandOf).map(command => [command.join(' '), command])).values(),
];

function offerForCommands(commands: string[][]): Offer {
  const risky = commands.some(isRisky);
  const text = joined([...new Set(commands.map(commandInWords))]);
  const what: OfferedRule[] = [{ text, m: { cmds: commands } }];
  if (commands.some(command => command.join(' ') === 'git push'))
    what.push({ text: `${text}, but not to main`, m: { cmds: commands, notMain: true }, only: 'free' });
  const [only] = commands;
  if (commands.length === 1 && only!.length > 1 && !risky)
    what.push({ text: `run any ${only![0]} command`, m: { cmds: [[only![0]!]] } });
  return { what, how: risky ? NEVER_FREE : LEVELS };
}

function offerForShell(input?: ToolInput | null): Offer | null {
  const steps = (parts(input?.command) || []).filter(step => !isHarmless(step));
  const isClear = steps.length > 0 && steps.length <= STEPS_AT_MOST && !steps.some(isUnclear);
  return isClear ? offerForCommands(uniqueCommands(steps)) : offerInWords(input?.description);
}

function offerForFile(file: string): Offer | null {
  if (!file) return null;
  const folder = path.dirname(file);
  const what: OfferedRule[] = [
    { text: `change ${shorten(path.basename(file), FILE_LENGTH)}`, m: { files: file } },
  ];
  if (!isWideFolder(folder)) {
    const text = `change files in ${shorten(fromHome(folder), FOLDER_LENGTH)}`;
    what.unshift({ text, m: { files: folder } });
  }
  return { what, how: runsByItself(file) ? NEVER_FREE : LEVELS };
}

function offerForTool(tool: string): Offer {
  const [, server, name] = /^mcp__(.+?)__(.+)$/.exec(tool) || [];
  if (!server || !name) return { what: [{ text: `use ${toolInWords(tool)}`, m: { tool } }], how: LEVELS };
  const app = spaced(server);
  return {
    what: [
      { text: `use ${spaced(name)} in ${app}`, m: { tool } },
      { text: `use anything in ${app}`, m: { tool: `mcp__${server}` } },
    ],
    how: LEVELS,
  };
}

export function offer(agentId: string, tool: string, input?: ToolInput | null): Offer | null {
  if (tool === 'Bash') return offerForShell(input);
  if (changesFiles(tool)) return offerForFile(fileOf(agentId, input));
  return offerForTool(tool);
}
