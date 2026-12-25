import type { PropsWithChildren } from 'react';

export const QuietNote = ({ children }: PropsWithChildren) => (
  <p className="m-0 mt-2 max-w-reading text-pretty wrap-anywhere text-dim">{children}</p>
);
