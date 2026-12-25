import type { MarkUpState } from './MarkUp.ts';

export function titleFor(
  { stage, view }: Pick<MarkUpState, 'stage' | 'view'>,
  name: string,
): [title: string, about: string] {
  switch (stage) {
    case 'mark':
      return [
        'Mark it up',
        `Draw or click on the picture, then say what should change. ${name} gets it all at once.`,
      ];
    case 'busy':
      return [`${name} is working on it`, 'You can close this. The new picture also lands in the chat.'];
    case 'done':
      return [view === 'old' ? 'The old one' : 'The new one', 'Both stay in the chat.'];
    case 'none':
      return [`${name} answered in the chat`, 'There is no new picture this time.'];
  }
}
