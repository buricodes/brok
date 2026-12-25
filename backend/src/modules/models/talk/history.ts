import type {
  AskedTool,
  Block,
  Message,
  ThoughtBlock,
  ToolMessage,
  ToolResultBlock,
  ToolUseBlock,
} from '../types.ts';

const CUT = 'This step was interrupted (Brok restarted or the step was stopped) and has no result.';

export const isToolUse = (block: Block): block is ToolUseBlock => block?.type === 'tool_use';
const isResult = (block: Block): block is ToolResultBlock => block?.type === 'tool_result';
const isThought = (block: Block): block is ThoughtBlock =>
  block.type === 'thinking' || block.type === 'redacted_thinking';

function resultsIn(message: Message | undefined): Block[] | null {
  if (message?.role !== 'user' || !Array.isArray(message.content)) return null;
  return message.content.some(isResult) ? message.content : null;
}

function giveEveryStepOneResult(history: Message[], index: number, content: Block[]) {
  const asked = content.filter(isToolUse).map(block => block.id);
  if (!asked.length) return;
  const found = new Map<string, ToolResultBlock>();
  const others: Block[] = [];
  let next = index + 1;
  for (let blocks = resultsIn(history[next]); blocks; blocks = resultsIn(history[++next])) {
    for (const block of blocks) {
      if (!isResult(block)) {
        others.push(block);
        continue;
      }
      const earlier = found.get(block.tool_use_id);
      const isWanted = asked.includes(block.tool_use_id) && (!earlier || earlier.content === CUT);
      if (isWanted) found.set(block.tool_use_id, block);
    }
  }
  const results = asked.map(
    (id): ToolResultBlock =>
      found.get(id) || { type: 'tool_result', tool_use_id: id, content: CUT, is_error: true },
  );
  history.splice(index + 1, next - index - 1, { role: 'user', content: [...results, ...others] });
}

function addMissingToolMessages(history: Message[], index: number, asked: AskedTool[]) {
  const answered = new Set<string>();
  let next = index + 1;
  while (history[next]?.role === 'tool') {
    answered.add((history[next] as ToolMessage).tool_call_id);
    next++;
  }
  const missing = asked
    .filter(call => !answered.has(call.id))
    .map((call): ToolMessage => ({ role: 'tool', tool_call_id: call.id, content: CUT }));
  history.splice(next, 0, ...missing);
}

export function heal(history: Message[]) {
  for (let index = 0; index < history.length; index++) {
    const message = history[index]!;
    if (message.role !== 'assistant') continue;
    if (Array.isArray(message.content)) giveEveryStepOneResult(history, index, message.content);
    else if (message.tool_calls?.length) addMissingToolMessages(history, index, message.tool_calls);
  }
  return history;
}

export function forgetThoughts(history: Message[]) {
  for (let index = history.length - 1; index >= 0; index--) {
    const message = history[index]!;
    if (message.role !== 'assistant' || !Array.isArray(message.content)) continue;
    if (message.content.some(isThought)) message.content = message.content.filter(block => !isThought(block));
    if (!message.content.length) history.splice(index, 1);
  }
}
