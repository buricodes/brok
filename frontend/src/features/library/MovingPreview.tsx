import { useEffect, useRef, useState } from 'react';
import type { LibraryItem } from '@shared/library.ts';
import { cn } from '@/lib/cn.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { fileAddress } from './look.ts';

type Stage = 'none' | 'loading' | 'playing' | 'leaving';

const HOVER_PAUSE = 160;
const FADE = 200;

export function usePreview(isVideo: boolean) {
  const [stage, setStage] = useState<Stage>('none');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  function later(next: Stage, pause: number) {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setStage(next), pause);
  }
  function leave() {
    clearTimeout(timer.current);
    if (stage === 'none') return;
    setStage('leaving');
    later('none', FADE);
  }
  const canPlay = isVideo && !prefersLessMotion();
  return {
    stage,
    onPlaying: () => setStage(now => (now === 'loading' ? 'playing' : now)),
    listeners: canPlay ? { onMouseEnter: () => later('loading', HOVER_PAUSE), onMouseLeave: leave } : {},
  };
}

interface MovingPreviewProps {
  item: LibraryItem;
  stage: Stage;
  onPlaying: () => void;
  className: string;
}

export function MovingPreview({ item, stage, onPlaying, className }: MovingPreviewProps) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (stage === 'leaving') video.current?.pause();
  }, [stage]);
  if (stage === 'none') return null;
  return (
    <video
      ref={video}
      src={fileAddress(item)}
      autoPlay
      muted
      loop
      playsInline
      onPlaying={onPlaying}
      className={cn(className, stage !== 'playing' && 'opacity-0')}
    />
  );
}
