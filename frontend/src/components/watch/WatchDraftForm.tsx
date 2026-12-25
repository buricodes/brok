import type { ReactNode } from 'react';
import type { WatchDraft } from '@shared/watches.ts';
import { PageButton } from '../PageButton.tsx';
import { PageParts } from './PageParts.tsx';
import { WatchChoices, type WatchChange } from './WatchChoices.tsx';

export interface DraftChange extends WatchChange {
  part?: string;
  agentId?: string;
}

interface WatchDraftFormProps {
  draft: WatchDraft;
  isBusy: boolean;
  onChange: (change: DraftChange) => Promise<boolean>;
  onStart: () => void;
  onLeave: () => void;
  children?: ReactNode;
}

export function WatchDraftForm({ draft, isBusy, onChange, onStart, onLeave, children }: WatchDraftFormProps) {
  return (
    <div className="mt-12 max-w-560">
      <PageParts draft={draft} onPick={part => void onChange({ part })} />
      <WatchChoices choices={draft} onChange={onChange} />
      {children}
      {draft.fault && (
        <p role="alert" className="m-0 mt-10 text-amber">
          {draft.fault}
        </p>
      )}
      <div className="mt-16 flex flex-wrap gap-8">
        <PageButton look="main" disabled={isBusy} onClick={onStart}>
          {isBusy ? 'Taking a first look' : 'Start watching'}
        </PageButton>
        <PageButton onClick={onLeave}>Not now</PageButton>
      </div>
    </div>
  );
}
