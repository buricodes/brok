import type { PropsWithChildren } from 'react';

const CONSOLE = 'https://console.cloud.google.com';

export function GoogleSteps() {
  return (
    <ol className="mt-14 mb-0 ps-20">
      <Step>
        Make a project and switch on <ConsoleLink to="/apis/library/drive.googleapis.com">Drive</ConsoleLink>,{' '}
        <ConsoleLink to="/apis/library/sheets.googleapis.com">Sheets</ConsoleLink>,{' '}
        <ConsoleLink to="/apis/library/docs.googleapis.com">Docs</ConsoleLink> and{' '}
        <ConsoleLink to="/apis/library/slides.googleapis.com">Slides</ConsoleLink>.
      </Step>
      <Step>
        Open <ConsoleLink to="/auth/audience">Audience</ConsoleLink>, choose External and press Publish app.
        If you skip this, Google signs you out every seven days.
      </Step>
      <Step>
        Open <ConsoleLink to="/auth/clients/create">Create client</ConsoleLink>, choose Desktop app, and copy
        the two values here.
      </Step>
    </ol>
  );
}

const Step = ({ children }: PropsWithChildren) => (
  <li className="ps-6 pb-10 text-option leading-21 text-pretty marker:text-dim marker:tabular-nums">
    {children}
  </li>
);

const ConsoleLink = ({ to, children }: PropsWithChildren<{ to: string }>) => (
  <a
    href={CONSOLE + to}
    target="_blank"
    rel="noreferrer"
    className="text-pink-soft underline decoration-underline-pink underline-offset-3"
  >
    {children}
  </a>
);
