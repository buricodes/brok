import { memo, useState } from 'react';
import type { ChatRow } from '@shared/chat.ts';
import { cn } from '@/lib/cn.ts';
import type { ChatAround } from '../chat.ts';
import { keepEndInView } from '../chatPlace.ts';
import { DoneWork } from './DoneWork.tsx';
import { LiveWork } from './LiveWork.tsx';

interface WorkBlockProps {
  steps: ChatRow[];
  isLive: boolean;
  around: ChatAround;
}

export interface WorkProps extends Omit<WorkBlockProps, 'isLive'> {
  isOpen: boolean;
  onToggle: () => void;
}

const isSameWork = (before: WorkBlockProps, after: WorkBlockProps) =>
  before.isLive === after.isLive &&
  before.around === after.around &&
  before.steps.length === after.steps.length &&
  before.steps.every((row, place) => row === after.steps[place]);

export const Work = memo(function Work({ isLive, ...rest }: WorkBlockProps) {
  const [isOpen, setIsOpen] = useState(false);
  const Kind = isLive ? LiveWork : DoneWork;
  return (
    <div
      className={cn(
        'work-calm flex w-work max-w-full flex-col items-stretch pb-2',
        isLive ? 'pt-12' : 'pt-6',
      )}
    >
      <Kind {...rest} isOpen={isOpen} onToggle={() => keepEndInView(() => setIsOpen(!isOpen))} />
    </div>
  );
}, isSameWork);
