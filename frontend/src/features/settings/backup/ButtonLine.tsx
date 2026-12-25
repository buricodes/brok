import type { PropsWithChildren } from 'react';

export const ButtonLine = ({ children }: PropsWithChildren) => (
  <div className="mt-10 flex flex-wrap items-center gap-8">{children}</div>
);
