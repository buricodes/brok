import type { ReactNode } from 'react';
import { TeamFace, type TeamMate } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';

interface MessageRowProps {
  isOwn?: boolean;
  children: ReactNode;
}

export const MessageRow = ({ isOwn, children }: MessageRowProps) => (
  <div
    data-message={isOwn ? 'own' : 'bot'}
    className={cn('group/message flex flex-col pt-10 pb-2', isOwn ? 'items-end' : 'items-start')}
  >
    {children}
  </div>
);

interface FromProps {
  mate?: TeamMate;
  mainBot?: string;
  children: string;
}

export const From = ({ mate, mainBot = '', children }: FromProps) => (
  <div className="mb-3 ms-4 flex items-center gap-6 text-label leading-22 text-text-quiet">
    {mate && <TeamFace mate={mate} mainBot={mainBot} size={16} />}
    {children}
  </div>
);
