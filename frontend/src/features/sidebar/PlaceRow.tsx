import type { ReactNode } from 'react';
import { Row } from './Row.tsx';

interface PlaceRowProps {
  place: string;
  name: string;
  icon: ReactNode;
  isOpen: boolean;
  onClick: () => void;
  children?: ReactNode;
}

export function PlaceRow({ place, name, icon, isOpen, onClick, children }: PlaceRowProps) {
  return (
    <Row
      data-page={place}
      onClick={onClick}
      isOpen={isOpen}
      className="mb-2 min-h-36 rounded-field px-8 text-control leading-20 font-medium"
    >
      <span className="grid w-36 place-items-center text-text-soft">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="size-18"
        >
          {icon}
        </svg>
      </span>
      <div className="min-w-0 flex-1 truncate">{name}</div>
      {children}
    </Row>
  );
}

export const Count = ({ children }: { children: number }) => (
  <span className="rounded-field bg-red px-6 text-tick leading-18 font-semibold text-white">{children}</span>
);
