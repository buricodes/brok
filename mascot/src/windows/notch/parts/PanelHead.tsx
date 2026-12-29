import type { ReactNode } from 'react';
import type { MascotMood } from '@/lib/mascots/index.ts';
import { BrokFace } from './BrokFace.tsx';

interface PanelHeadProps {
  title: ReactNode;
  pose?: string;
  mood?: MascotMood;
  children?: ReactNode;
}

export const PanelHead = ({ title, pose = 'hop', mood, children }: PanelHeadProps) => (
  <div className="ears pr-12 pl-16">
    <span className="ear">
      <BrokFace size={20} mood={mood} className={pose} />
      {title}
    </span>
    {children}
  </div>
);
