import { changesFiles } from './files.ts';
import type { RuleGroup } from '../types.ts';

const READING_FILES = ['Read', 'Glob', 'Grep', 'LS'];
const BROWSER_TOOL = /^mcp__(browser|claude-in-chrome|playwright)__/;
const ACTS_IN_BROWSER =
  /click|type|press|fill|select|navigate|evaluate|run_code|upload|drag|dialog|form_input|computer|javascript/;

export const GROUPS: RuleGroup[] = ['commands', 'files', 'web', 'browser', 'apps'];

export function groupOf(tool: string, app?: object | null): RuleGroup | '' {
  if (app) return 'apps';
  if (tool === 'Bash') return 'commands';
  if (changesFiles(tool) || READING_FILES.includes(tool)) return 'files';
  if (tool === 'WebFetch' || tool === 'WebSearch') return 'web';
  if (BROWSER_TOOL.test(tool)) return ACTS_IN_BROWSER.test(tool) ? 'browser' : '';
  return tool.startsWith('mcp__') && !tool.startsWith('mcp__brok__') ? 'apps' : '';
}
