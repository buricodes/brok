import type { Message, ToolMessage } from '../types.ts';

const SHORT_ENOUGH = 300;
const LEFT_OUT = '(Left out to save room. Run the tool again if you still need this.)';
const CUT_SHORT = '\n(Cut short to save room. Ask for a smaller part to see more.)';

const sizeOf = (history: Message[]) => JSON.stringify(history).length;
const isRequest = ({ role, content }: Message) => role === 'user' && typeof content === 'string';
const isLongResult = (message: Message): message is ToolMessage =>
  message.role === 'tool' && message.content.length > SHORT_ENOUGH;

function dropOldTurns(history: Message[], task: Message, goal: number) {
  while (sizeOf(history) > goal) {
    const taskAt = history.indexOf(task);
    const next = history.findIndex((message, i) => i > 0 && i <= taskAt && isRequest(message));
    if (next < 0) return;
    history.splice(0, next);
  }
}

function clearResults(results: ToolMessage[], history: Message[], goal: number) {
  let size = sizeOf(history);
  for (const result of results) {
    if (size <= goal) return;
    size -= result.content.length - LEFT_OUT.length;
    result.content = LEFT_OUT;
  }
}

function shortenResults(results: ToolMessage[], history: Message[], most: number) {
  const tooMuch = sizeOf(history) - most;
  if (tooMuch <= 0 || !results.length) return;
  const cut = Math.ceil(tooMuch / results.length) + JSON.stringify(CUT_SHORT).length;
  for (const result of results)
    result.content = result.content.slice(0, Math.max(SHORT_ENOUGH, result.content.length - cut)) + CUT_SHORT;
}

export function fitIn(history: Message[], task: Message, most: number) {
  if (sizeOf(history) <= most) return;
  const goal = most / 2;
  dropOldTurns(history, task, goal);
  const latestAnswer = history.findLastIndex(({ role }) => role === 'assistant');
  clearResults(history.slice(0, Math.max(0, latestAnswer)).filter(isLongResult), history, goal);
  shortenResults(history.slice(latestAnswer + 1).filter(isLongResult), history, most);
}
