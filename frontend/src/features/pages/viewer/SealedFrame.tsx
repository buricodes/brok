import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import { frameMessageSchema, type FrameMessage } from './frameMessages.ts';

const LATEST_SHOW_MS = 700;

export type FrameStage = 'waiting' | 'shown' | 'leaving';

interface SealedFrameProps {
  pageId: string;
  title: string;
  version: number;
  stage: FrameStage;
  isFull: boolean;
  onOpen: (port: MessagePort) => void;
  onMessage: (message: FrameMessage) => void;
  onShow: () => void;
  onEscaped: () => void;
}

export function SealedFrame({ pageId, title, version, stage, isFull, ...events }: SealedFrameProps) {
  const channel = useRef<MessageChannel>(null);
  const loads = useRef(0);
  const frame = useRef<HTMLIFrameElement>(null);

  const open = useEffectEvent(events.onOpen);
  const hear = useEffectEvent(({ data }: MessageEvent<unknown>) => {
    const message = frameMessageSchema.safeParse(data);
    if (message.success) events.onMessage(message.data);
  });
  const show = useEffectEvent(events.onShow);
  const escape = useEffectEvent(events.onEscaped);

  useLayoutEffect(() => {
    const line = new MessageChannel();
    channel.current = line;
    line.port1.onmessage = event => hear(event);
    open(line.port1);
    let timer = 0;
    const element = frame.current;
    function load() {
      loads.current += 1;
      if (loads.current > 1) return escape();
      element?.contentWindow?.postMessage({ brok: pageId }, '*', [line.port2]);
      timer = window.setTimeout(() => show(), LATEST_SHOW_MS);
    }
    element?.addEventListener('load', load);
    return () => {
      element?.removeEventListener('load', load);
      clearTimeout(timer);
      line.port1.close();
    };
  }, [pageId]);

  return (
    <iframe
      ref={frame}
      title={title}
      sandbox="allow-scripts allow-forms"
      referrerPolicy="no-referrer"
      src={`/brok/app/page-frame?id=${encodeURIComponent(pageId)}&v=${version}`}
      className={cn(
        'absolute inset-0 size-full border-0 transition-opacity duration-220 ease-out',
        isFull ? 'bg-page' : 'bg-black',
        stage !== 'shown' && 'pointer-events-none opacity-0',
      )}
    />
  );
}
