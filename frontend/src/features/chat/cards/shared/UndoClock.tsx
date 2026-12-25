import { useState } from 'react';

interface UndoClockProps {
  endsAt: number;
  waitMs: number;
}

export function UndoClock({ endsAt, waitMs }: UndoClockProps) {
  const [passed] = useState(() => Math.max(0, waitMs - Math.max(0, endsAt - Date.now())));
  return (
    <div className="relative mt-10 h-3 w-220 max-w-full overflow-hidden rounded-mark bg-track">
      <i
        data-clock=""
        className="absolute inset-0 origin-left animate-undo-clock bg-pink"
        style={{ animationDuration: `${waitMs}ms`, animationDelay: `-${passed}ms` }}
      />
    </div>
  );
}
