import type { ReactNode } from 'react';
import { BrokFace } from './BrokFace.tsx';

interface PanelHeadProps {
  title: ReactNode;
  pose?: string;
  children?: ReactNode;
}

export const PanelHead = ({ title, pose = 'hop', children }: PanelHeadProps) => (
  <div className="ears pr-12 pl-16">
    <span className="ear">
      <BrokFace size={20} className={pose} />
      {title}
    </span>
    {children}
  </div>
);
