import { useRef, useState } from 'react';
import type { MessageToFrame } from './frameMessages.ts';
import type { FrameStage } from './SealedFrame.tsx';

const LEAVE_MS = 260;

interface OpenFrame {
  key: number;
  version: number;
  stage: FrameStage;
}

const nextFrame = (frames: OpenFrame[], version: number): OpenFrame => ({
  key: (frames.at(-1)?.key ?? 0) + 1,
  version,
  stage: 'waiting',
});

export function useFrames(version: number) {
  const [frames, setFrames] = useState<OpenFrame[]>(() => [nextFrame([], version)]);
  const port = useRef<MessagePort>(null);
  const newest = frames.at(-1);
  if (newest?.version !== version) setFrames([...frames, nextFrame(frames, version)]);

  function show(key: number) {
    setFrames(open =>
      open.map(frame => ({
        ...frame,
        stage: frame.key === key ? 'shown' : frame.key < key ? 'leaving' : frame.stage,
      })),
    );
    setTimeout(() => setFrames(open => open.filter(frame => frame.key >= key)), LEAVE_MS);
  }

  function replace(key: number) {
    setFrames(open => {
      const others = open.filter(frame => frame.key !== key);
      return key === open.at(-1)?.key ? [...others, nextFrame(open, version)] : others;
    });
  }

  return {
    frames,
    port,
    show,
    replace,
    isNewest: (key: number) => key === newest?.key,
    post: (message: MessageToFrame) => port.current?.postMessage(message),
  };
}
