import type { ReactNode } from 'react';
import type { PullRequest } from '@shared/links.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { useStore } from '@/lib/Store.ts';
import { cn } from '@/lib/cn.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import { ChangedBar } from './ChangedBar.tsx';
import { ChangedFiles } from './ChangedFiles.tsx';
import { openedFiles } from './OpenedFiles.ts';
import { counted } from '@/lib/counted.ts';
import { requestState, type Tone } from './requestState.ts';

const TONES: Record<Tone, string> = {
  plain: '',
  good: 'text-request-good',
  bad: 'text-request-bad',
  merged: 'text-request-merged',
  warning: 'text-level-ask',
};

interface PullRequestCardProps {
  link: string;
  request: PullRequest;
}

export function PullRequestCard({ link, request }: PullRequestCardProps) {
  const isOpen = useStore(openedFiles).has(link);
  const { title, repo, number, add, del, count, files } = request;
  const state = requestState(request);
  return (
    <article className="w-full animate-preview-in border-0 border-b border-solid border-rule pt-10 pb-14 motion-reduce:animate-none">
      <div className="flex items-start gap-12">
        <span
          className={cn(
            'mt-1 flex-none transition-colors duration-200 ease-[ease]',
            TONES[state.tone] || 'text-text-soft',
          )}
        >
          <MergeIcon />
        </span>
        <div className="min-w-0">
          <b className="block text-body font-semibold wrap-anywhere">{title}</b>
          <Fact role="status">
            <span className={TONES[state.tone]}>{state.title}</span>
            {state.note && `. ${state.note}`}
          </Fact>
          <Fact>{`${repo} #${number}`}</Fact>
        </div>
      </div>
      {add + del > 0 && <ChangedBar added={add} removed={del} />}
      <Fact>
        <span className={TONES.good}>{counted(add, 'line added', 'lines added')}</span>
        {', '}
        <span className={TONES.bad}>{`${del.toLocaleString('en-GB')} removed`}</span>
        {`, in ${counted(count, 'file', 'files')}`}
      </Fact>
      <ChangedFiles files={files} count={count} isOpen={isOpen} />
      <div className="mt-14 flex flex-wrap gap-8">
        <a
          href={safeAddress(link)}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-32 items-center rounded-field bg-text px-14 text-detail leading-[inherit] font-medium text-page no-underline hover:bg-brightest"
        >
          Open on GitHub
        </a>
        {files.length > 0 && (
          <SoftButton aria-expanded={isOpen} onClick={() => openedFiles.toggle(link)}>
            {isOpen ? 'Hide the files' : 'Show the files'}
          </SoftButton>
        )}
      </div>
    </article>
  );
}

const Fact = ({ role, children }: { role?: 'status'; children: ReactNode }) => (
  <p role={role} className="mx-0 mt-2 mb-0 text-note wrap-anywhere text-text-soft">
    {children}
  </p>
);

const MergeIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    aria-hidden="true"
    className="block size-20"
  >
    <circle cx="6" cy="6" r="2.5" />
    <circle cx="6" cy="18" r="2.5" />
    <circle cx="18" cy="18" r="2.5" />
    <path d="M6 8.5v7M18 15.5V10a4 4 0 0 0-4-4h-2" />
  </svg>
);
