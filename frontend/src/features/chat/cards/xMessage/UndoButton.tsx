import { useState } from 'react';
import { SoftButton } from '@/components/SoftButton.tsx';

interface UndoButtonProps {
  endsAt: number;
  waitMs: number;
  disabled: boolean;
  onClick: () => void;
}

export function UndoButton({ endsAt, waitMs, ...rest }: UndoButtonProps) {
  const [passed] = useState(() => Math.max(0, waitMs - Math.max(0, endsAt - Date.now())));
  return (
    <SoftButton className="press-motion relative overflow-hidden enabled:active:scale-96" {...rest}>
      <span className="relative">Undo</span>
      <i
        data-clock=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 origin-left animate-send-fill bg-send-bar"
        style={{ animationDuration: `${waitMs}ms`, animationDelay: `-${passed}ms` }}
      />
    </SoftButton>
  );
}
