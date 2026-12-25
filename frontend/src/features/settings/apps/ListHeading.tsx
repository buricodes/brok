import type { PropsWithChildren } from 'react';

export function ListHeading({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <div className="mt-28 flex items-end justify-between gap-16 border-b border-rule pb-8">
      <h3 className="text-control font-semibold">{title}</h3>
      {children}
    </div>
  );
}
