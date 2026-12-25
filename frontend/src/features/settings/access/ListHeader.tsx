import type { PropsWithChildren } from 'react';

interface ListHeaderProps extends PropsWithChildren {
  title: string;
}

export function ListHeader({ title, children }: ListHeaderProps) {
  return (
    <div className="mt-28 flex items-end justify-between gap-16 border-b border-rule pb-8">
      <h3 className="text-control font-semibold">{title}</h3>
      {children}
    </div>
  );
}
