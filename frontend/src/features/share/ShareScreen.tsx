import type { ReactNode } from 'react';

interface ShareScreenProps {
  title: string;
  note?: string;
  children?: ReactNode;
}

export function ShareScreen({ title, note, children }: ShareScreenProps) {
  return (
    <div className="mx-auto max-w-share px-24 pb-56 text-option [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-2 [&_:focus-visible]:outline-pink-soft">
      <div className="mb-4 text-page-title leading-[inherit] font-semibold">{title}</div>
      {note && <div className="mb-18 text-control leading-[inherit] text-text-quiet">{note}</div>}
      {children}
    </div>
  );
}

export const TwoColumns = ({ children }: { children: ReactNode }) => (
  <div className="mt-22 grid grid-cols-[minmax(0,1fr)] gap-24 broad:grid-cols-[minmax(0,280px)_minmax(0,1fr)] broad:gap-56">
    {children}
  </div>
);

export const Column = ({ children }: { children: ReactNode }) => (
  <section className="min-w-0 motion-safe:animate-share-in [&>h3:first-child]:mt-0">{children}</section>
);

export const Heading = ({ children }: { children: ReactNode }) => (
  <h3 className="m-0 mt-26 text-control leading-[inherit] font-semibold">{children}</h3>
);

export const Buttons = ({ children }: { children: ReactNode }) => (
  <div className="mt-22 flex flex-wrap items-center gap-8">{children}</div>
);
