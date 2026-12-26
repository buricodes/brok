import type { ReactNode } from 'react';
import { FormattedText } from '@/components/formattedText/FormattedText.tsx';
import { cn } from '@/lib/cn.ts';

const SHAPE = 'rounded-bubble px-12 py-7 text-message wrap-anywhere';

export const OwnBubble = ({ children }: { children: ReactNode }) => (
  <div data-words="" className={cn(SHAPE, 'max-w-own-bubble bg-own text-own-text whitespace-pre-wrap')}>
    {children}
  </div>
);

export const BotBubble = ({ text, isStreaming }: { text: string; isStreaming?: boolean }) => (
  <div
    data-words=""
    className={cn(
      SHAPE,
      'message-text text max-w-bubble min-w-0 bg-fill-faint',
      isStreaming &&
        "after:ms-6 after:inline-block after:size-8 after:animate-typing after:rounded-half after:bg-text after:align-[1px] after:content-['']",
    )}
  >
    <FormattedText text={text} />
  </div>
);
