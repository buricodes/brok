import { memo, use, useMemo } from 'react';
import { cn } from '@/lib/cn.ts';
import { readCode } from '@/lib/code/readCode.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { CodeLines, type CodeLayout } from './CodeLines.tsx';
import { MessageId } from './MessageId.ts';
import { PostableMessage } from './PostableMessage.ts';
import { PostButton } from '../PostButton.tsx';
import { SMALL_BUTTON, SmallButton } from './SmallButton.tsx';
import { TellingButton } from './TellingButton.tsx';
import { useTooWide } from './useTooWide.ts';

const BOX: Record<CodeLayout, string> = {
  lines: '',
  alone: 'flex items-center',
  said: 'flex flex-col items-stretch gap-2 wide:flex-row wide:items-start wide:gap-8',
};
const HEAD: Record<CodeLayout, string> = {
  lines: 'min-h-40 ps-14 pe-6',
  alone: 'order-2 min-h-40 pe-6',
  said: 'order-2 min-h-34 ps-5 pe-6 pb-4 wide:min-h-40 wide:ps-0 wide:pb-0',
};

interface CodeBoxProps {
  info: string;
  source: string;
  place?: number;
}

export const CodeBox = memo(function CodeBox({ info, source, place = 0 }: CodeBoxProps) {
  const code = useMemo(() => readCode(info, source), [info, source]);
  const { file, label, text, isPlain, lines, hiddenLines } = code;
  const message = use(MessageId);
  const postable = use(PostableMessage);
  const canPost = isPlain && !!postable;
  const [isWrapped, setIsWrapped] = useKeptState(message ? `wrap ${message} ${place}` : undefined, false);
  const { box, isTooWide } = useTooWide(text, isWrapped);
  const layout = canPost ? 'said' : text.includes('\n') ? 'lines' : 'alone';
  return (
    <div
      data-code={layout}
      data-wrapped={isWrapped || undefined}
      className={cn(
        'mt-8 mb-12 max-w-full min-w-0 overflow-hidden rounded-menu bg-code-back shadow-code',
        BOX[layout],
      )}
    >
      <div className={cn('flex items-center gap-2 text-note text-text-soft', HEAD[layout])}>
        {layout === 'lines' && (
          <span title={file} className="min-w-0 flex-1 truncate">
            {label}
          </span>
        )}
        {isTooWide && !canPost && (
          <SmallButton aria-pressed={isWrapped} onClick={() => setIsWrapped(!isWrapped)}>
            {isWrapped ? 'Keep lines long' : 'Wrap lines'}
          </SmallButton>
        )}
        {canPost && <PostButton rowId={postable} words={text} className={SMALL_BUTTON} />}
        <TellingButton done="Copied" onPress={() => navigator.clipboard.writeText(text)}>
          Copy
        </TellingButton>
      </div>
      <pre
        ref={box}
        tabIndex={0}
        aria-label={`Code, ${label}`}
        className="focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-pink-soft"
      >
        <CodeLines lines={lines} hiddenLines={hiddenLines} layout={layout} />
      </pre>
    </div>
  );
});
