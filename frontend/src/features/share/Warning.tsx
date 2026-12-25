import type { ReactNode } from 'react';

export function Warning({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div role="alert" className="mt-14 border-s-2 border-level-ask ps-14 text-warning-words">
      <b className="font-semibold">{title}</b>
      {children}
    </div>
  );
}
