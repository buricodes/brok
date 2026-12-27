import type { ToolInput } from './types.ts';

const BROWSER = 'mcp__browser__browser_';
const MAY_USE = new Set([
  'navigate',
  'navigate_back',
  'snapshot',
  'take_screenshot',
  'click',
  'hover',
  'type',
  'fill_form',
  'select_option',
  'press_key',
  'drag',
  'wait_for',
  'resize',
  'console_messages',
  'mouse_move_xy',
  'mouse_click_xy',
  'mouse_drag_xy',
  'mouse_wheel',
]);
const LOOKS = new Set(['ToolSearch', 'TodoWrite', 'mcp__brok__check_result']);
const ONLY_CHECKING =
  'You are only checking a teammate’s work. Use the browser on that one address and check_result, nothing else.';

interface Limit {
  origin: string;
  isRunning: () => boolean;
}
const looking = new Map<string, Limit>();

const originOf = (address: unknown) => {
  try {
    return new URL(String(address)).origin;
  } catch {
    return '';
  }
};

export const lookOnly = (agentId: string, address: string, isRunning: () => boolean) =>
  looking.set(agentId, { origin: originOf(address), isRunning });
export const lookFreely = (agentId: string) => looking.delete(agentId);

function mayDo(origin: string, tool: string, input: ToolInput) {
  if (LOOKS.has(tool)) return true;
  if (!tool.startsWith(BROWSER) || !MAY_USE.has(tool.slice(BROWSER.length))) return false;
  return tool !== `${BROWSER}navigate` || originOf(input.url) === origin;
}

export function whileChecking(agentId: string, tool: string, input: ToolInput) {
  const limit = looking.get(agentId);
  if (!limit?.isRunning()) return null;
  return mayDo(limit.origin, tool, input) ? { may: true, why: '' } : { may: false, why: ONLY_CHECKING };
}
