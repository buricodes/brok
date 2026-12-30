import { hideInside } from '../../../lib/secrets/index.ts';
import type { Block, Job, Message } from './types.ts';

const SCREENS_KEPT = 2;
const BLOCKS_IN_A_SCREEN = 2;
const BLOCKS_BEFORE_CLEARING = 6;
const FORGOTTEN: Block = { type: 'text', text: '(an older screen, gone now)' };

const blocksOf = ({ content }: Message) => (Array.isArray(content) ? content : []);
const isPartOfScreen = (block: Block) => block.screen || block.type === 'image';

function forgetOldBlocks(history: Message[]) {
  const shown = history
    .flatMap(blocksOf)
    .flatMap(block => (block.type === 'tool_result' ? block.content! : [block]));
  const screens = shown.filter(isPartOfScreen);
  if (screens.length <= BLOCKS_BEFORE_CLEARING) return;
  const old = new Set(screens.slice(0, -SCREENS_KEPT * BLOCKS_IN_A_SCREEN));
  const keep = (block: Block): Block => {
    if (block.type === 'tool_result') return { ...block, content: block.content!.map(keep) };
    return old.has(block) ? FORGOTTEN : block;
  };
  for (const message of history)
    if (Array.isArray(message.content)) message.content = message.content.map(keep);
}

function forgetOldTexts(history: Message[]) {
  const answers = history.filter(({ role, content }) => role === 'tool' && typeof content === 'string');
  for (const answer of answers.slice(0, -SCREENS_KEPT)) {
    const text = answer.content as string;
    const start = text.indexOf('<screen_');
    if (start >= 0) answer.content = text.slice(0, start) + FORGOTTEN.text;
  }
}

export function forgetOldScreens(history: Message[]) {
  forgetOldBlocks(history);
  forgetOldTexts(history);
}

export const withoutMarks = (history: Message[]): Message[] =>
  JSON.parse(JSON.stringify(history, (name, value) => (name === 'screen' ? undefined : value)));

const isPicture = ({ type }: Block) => type === 'image';

export function resultOf(job: Job, callId: string, shown: Block[], hasFailed: boolean): Message {
  const content = hideInside(shown);
  if (job.mind.apiProvider !== 'anthropic')
    return {
      role: 'tool',
      tool_call_id: callId,
      content: content.map(block => block.text || '').join('\n'),
    };
  const result: Block = {
    type: 'tool_result',
    tool_use_id: callId,
    content: hasFailed ? content.filter(block => !isPicture(block)) : content,
    is_error: hasFailed,
  };
  return { role: 'user', content: hasFailed ? [result, ...content.filter(isPicture)] : [result] };
}
