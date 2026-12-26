import type { ChatTools } from '../../chat.ts';

export const useCopy =
  ({ note }: ChatTools) =>
  (words: string) =>
    void navigator.clipboard.writeText(words).then(
      () => note('Copied'),
      () => note('Could not copy'),
    );
