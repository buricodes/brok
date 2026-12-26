import type { PullWatch } from '@shared/pullWatch.ts';
import { momentInWords } from '@/lib/times.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import type { PullTools } from './usePull.ts';

function noteOf({ stage, note, endedAt = 0, hasNewCode }: PullWatch) {
  if (stage === 'merged') return `Merged ${momentInWords(endedAt)}, I stopped watching`;
  if (stage === 'closed') return `Closed without merging ${momentInWords(endedAt)}, I stopped watching`;
  if (stage === 'merging') return 'Merging it';
  return hasNewCode ? `Something new was added. ${note}` : note;
}

export function PullActions({ pull, tools }: { pull: PullWatch; tools: PullTools }) {
  const { stage, fileCount, hasNewCode } = pull;
  const mustLook = stage === 'ready' && !!hasNewCode;
  const isMerging = stage === 'merging' || tools.isBusy('merge');
  const allFiles = fileCount === 1 ? 'The whole change' : `All ${fileCount} files`;
  return (
    <div className="mt-14 flex min-h-32 flex-wrap items-center gap-x-8 gap-y-6">
      {mustLook && (
        <CardButton look="primary" onClick={tools.toggleFiles} disabled={tools.isBusy('files')}>
          See what is new
        </CardButton>
      )}
      {!mustLook && (stage === 'ready' || isMerging) && (
        <CardButton look="primary" onClick={tools.merge} disabled={isMerging}>
          Merge it
        </CardButton>
      )}
      {fileCount > 0 && !mustLook && (
        <CardLink onClick={tools.toggleFiles} disabled={tools.isBusy('files')} aria-expanded={!!tools.files}>
          {tools.files ? 'Show less' : allFiles}
        </CardLink>
      )}
      <CardLink onClick={tools.open}>Open on GitHub</CardLink>
      <span role="status" className="text-detail text-dim">
        {noteOf(pull)}
      </span>
    </div>
  );
}
