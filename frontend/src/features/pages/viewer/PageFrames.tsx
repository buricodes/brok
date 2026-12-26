import type { Page } from '@shared/pages.ts';
import { SealedFrame } from './SealedFrame.tsx';
import type { useFrameEvents } from './useFrameEvents.ts';
import type { useFrames } from './useFrames.ts';

interface PageFramesProps extends ReturnType<typeof useFrameEvents> {
  page: Page;
  held: ReturnType<typeof useFrames>;
  isFull: boolean;
  isCommenting: boolean;
}

export function PageFrames({ page, held, isFull, isCommenting, hear, top }: PageFramesProps) {
  const { frames, port, show, replace, isNewest, post } = held;

  function showFrame(key: number, stage: string) {
    if (stage !== 'waiting') return;
    if (top.current && isNewest(key)) post({ type: 'top', y: top.current });
    show(key);
  }
  return frames.map(({ key, version, stage }) => (
    <SealedFrame
      key={key}
      pageId={page.id}
      title={page.title}
      version={version}
      stage={stage}
      isFull={isFull}
      onOpen={opened => {
        port.current = opened;
        post({ type: 'light', on: !!page.isLight });
        if (isCommenting) post({ type: 'mode', on: true });
      }}
      onMessage={message => {
        if (!isNewest(key)) return;
        if (message.type !== 'ready') return hear(message);
        showFrame(key, stage);
      }}
      onShow={() => showFrame(key, stage)}
      onEscaped={() => replace(key)}
    />
  ));
}
