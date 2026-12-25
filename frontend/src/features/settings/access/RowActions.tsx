import type { PropsWithChildren, SubmitEvent } from 'react';

const SHAPE =
  'col-[2/-1] flex flex-none animate-side-in items-center justify-start gap-8 broad:col-[3/-1] broad:justify-end';

export const RowActions = ({ children }: PropsWithChildren) => <div className={SHAPE}>{children}</div>;

interface RowFormProps extends PropsWithChildren {
  onSubmit: () => void;
}

export function RowForm({ onSubmit, children }: RowFormProps) {
  function submit(event: SubmitEvent) {
    event.preventDefault();
    onSubmit();
  }
  return (
    <form onSubmit={submit} className={SHAPE}>
      {children}
    </form>
  );
}
