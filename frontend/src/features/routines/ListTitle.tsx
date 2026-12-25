import type { ReactNode } from 'react';

export function ListTitle({
  title,
  isLive,
  children,
}: {
  title: string;
  isLive?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="mt-34 mb-4 flex items-baseline gap-12">
      <h2 role={isLive ? 'status' : undefined} className="m-0 flex-1 text-control font-semibold">
        {title}
      </h2>
      {children}
    </div>
  );
}
