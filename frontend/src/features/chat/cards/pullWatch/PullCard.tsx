import { useState } from 'react';
import type { PullWatch } from '@shared/pullWatch.ts';
import type { CardProps } from '../Card.tsx';
import type { ChatAround } from '../../chat.ts';
import { Fault } from '../shared/CardWords.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { EveryFile } from './EveryFile.tsx';
import { PullActions } from './PullActions.tsx';
import { PullCode } from './PullCode.tsx';
import { Remark } from './Remark.tsx';
import { usePull } from './usePull.ts';

const SEEN_AFTER_MS = 600;

export function PullCard({ row, around }: CardProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const pull = row.b.message?.pull;
  if (!pull) return null;
  return (
    <FoundFrame isNew={isNew}>
      <Followed key={row.id} {...{ pull, around, isNew }} />
    </FoundFrame>
  );
}

interface FollowedProps {
  pull: PullWatch;
  around: ChatAround;
  isNew: boolean;
}

function Followed({ pull, around, isNew }: FollowedProps) {
  const tools = usePull(pull, around);
  const [known] = useState(() => new Set(isNew ? [] : pull.remarks.map(({ id }) => id)));
  const { title, repo, number, lines, file, remarks, fault } = pull;
  return (
    <section aria-label={`Pull request ${title}`}>
      <h4 className="m-0 flex items-start gap-10 text-body font-semibold">
        <PullIcon />
        <span className="min-w-0 wrap-anywhere">{title}</span>
      </h4>
      <p className="m-0 mt-2 ps-28 text-detail wrap-anywhere text-dim">{`${repo} #${number}`}</p>
      {tools.files ? <EveryFile files={tools.files} /> : <PullCode lines={lines} name={file} />}
      <ul className="m-0 list-none p-0">
        {remarks.map(remark => (
          <Remark key={remark.id} remark={remark} isNew={!known.has(remark.id)} />
        ))}
      </ul>
      {fault && (
        <div className="mt-12">
          <Fault>{fault}</Fault>
        </div>
      )}
      <PullActions pull={pull} tools={tools} />
    </section>
  );
}

const PullIcon = () => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="mt-2 size-18 flex-none text-pink-soft"
  >
    <circle cx="6" cy="6" r="2.6" />
    <circle cx="6" cy="18" r="2.6" />
    <circle cx="18" cy="18" r="2.6" />
    <path d="M6 8.6v6.8M18 15.4V10a4 4 0 0 0-4-4h-2.5" />
  </svg>
);
