import type { Block, Message } from '../types.ts';

const text = (words: string): Block => ({ type: 'text', text: words });

function ownWords({ content }: Message): Block[] {
  if (typeof content === 'string') return [text(`You answered: ${content}`)];
  return content.map(block => text(`You answered: ${JSON.stringify(block.input ?? block.text)}`));
}

const given = ({ content }: Message): Block[] =>
  typeof content === 'string'
    ? [text(content)]
    : content.flatMap(block => (block.type === 'tool_result' ? block.content || [] : [block]));

const isOwn = ({ role }: Message) => role === 'assistant';

export const newsIn = (messages: Message[]) => messages.filter(message => !isOwn(message)).flatMap(given);

export function wholeStory(messages: Message[]): Block[] {
  if (!messages.some(isOwn)) return newsIn(messages);
  const story = messages.flatMap(message => (isOwn(message) ? ownWords(message) : given(message)));
  return [text('You are in the middle of this job. What happened so far:'), ...story];
}
