import type { ReactNode } from 'react';
import { BrokFace } from '../parts/BrokFace.tsx';
import { nth } from '../parts/order.ts';

interface MeetingCardProps {
  title: string;
  about: string;
  children: ReactNode;
}

export const MeetingCard = ({ title, about, children }: MeetingCardProps) => (
  <div className="body flex flex-col gap-14 px-18 pt-44 pb-18">
    <div className="in flex items-center gap-12" style={nth(0)}>
      <BrokFace size={34} className="hop" />
      <div className="min-w-0 flex-1">
        <div className="mtt">{title}</div>
        <div className="mts">{about}</div>
      </div>
    </div>
    <div className="in flex items-center gap-6" style={nth(1)}>
      {children}
    </div>
  </div>
);
