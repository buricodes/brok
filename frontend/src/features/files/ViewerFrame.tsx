import type { ReactNode } from 'react';
import type { FileFacts } from '@shared/chatFiles.ts';
import { Icon } from '@/components/Icon.tsx';
import { RoundButton } from '@/components/RoundButton.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import type { Saving } from '@/lib/useSaving.ts';
import { useWindowActions } from '@/lib/windowActions.ts';

export interface ViewerActions {
  onAsk: (file: Pick<FileFacts, 'path' | 'name' | 'size'>) => void;
  onClose: () => void;
}

export interface ViewerProps extends ViewerActions {
  place: string;
  facts: FileFacts;
}

interface ViewerFrameProps extends ViewerActions {
  facts: FileFacts;
  about: string;
  saving: Saving;
  saveWords?: string;
  onSave: () => void;
  children: ReactNode;
}

export function ViewerFrame(props: ViewerFrameProps) {
  const { facts, about, saving, saveWords = 'Save', onSave, onAsk, onClose, children } = props;
  const { isSaving, isSaved, showSaved } = saving;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex min-h-58 flex-none items-center gap-8 px-12 ps-18">
        <div className="min-w-0 flex-1">
          <h2 title={facts.name} className="m-0 truncate text-body font-semibold">
            {facts.name}
          </h2>
          <p className="m-0 truncate text-small text-text-soft tabular-nums">{about}</p>
        </div>
        <SoftButton onClick={() => onAsk(facts)} className="press-motion rounded-pill active:scale-96">
          <Icon name="comment" className="size-16" />
          Ask
        </SoftButton>
        <SoftButton
          look="primary"
          disabled={isSaving}
          onClick={isSaved ? showSaved : onSave}
          className="press-motion rounded-pill font-semibold active:scale-96"
        >
          {isSaved ? 'Show in Finder' : saveWords}
        </SoftButton>
        <RoundButton label="Close" onClick={onClose}>
          <Icon name="close" className="size-15" />
        </RoundButton>
      </header>
      <span role="status" className="unseen">
        {isSaved && 'Saved in Downloads'}
      </span>
      <div className="min-h-0 flex-1 overflow-auto overscroll-contain px-18 pt-4 pb-28">{children}</div>
    </div>
  );
}

export const ViewerNote = ({ children }: { children: ReactNode }) => (
  <p className="m-0 py-10 text-detail text-pretty text-text-soft">{children}</p>
);

interface OpenElsewhereProps {
  path: string;
  children: string;
}

export function OpenElsewhere({ path, children }: OpenElsewhereProps) {
  const { revealFile } = useWindowActions();
  return (
    <button
      type="button"
      onClick={() => revealFile(path, true)}
      className="text-text underline underline-offset-3 hover:text-brightest"
    >
      {children}
    </button>
  );
}
