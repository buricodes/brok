import { useState } from 'react';
import type { Summary } from '@shared/day.ts';
import { BrokFace } from '../parts/BrokFace.tsx';
import { PillButton } from '../parts/PillButton.tsx';
import type { ReportTools } from '../useReport.ts';

interface BrokNoteProps {
  summary: Summary;
  tools: ReportTools;
  onTalk: () => void;
}

export function BrokNote({ summary, tools, onTalk }: BrokNoteProps) {
  const [copied, setCopied] = useState<Summary>();
  const { headline, wins, ideas } = summary;

  async function copy() {
    const told = (ideas ?? []).map(({ title, body }) => `${title}: ${body}`);
    try {
      await navigator.clipboard.writeText([headline, ...(wins ?? []), ...told].join('\n\n'));
      setCopied(summary);
    } catch {
      setCopied(undefined);
    }
  }
  return (
    <div className="flex min-w-0 items-start gap-14 pt-12 pb-28">
      <BrokFace size={32} />
      <div>
        <p className="m-0 max-w-headline text-day-headline tracking-headline text-pretty text-text">
          {headline}
        </p>
        {!!wins?.length && (
          <ul className="m-0 mt-8 ps-18 text-day-words text-text-soft">
            {wins.map(win => (
              <li key={win}>{win}</li>
            ))}
          </ul>
        )}
        <div className="mt-12 flex gap-8">
          <PillButton onClick={onTalk}>Talk it through</PillButton>
          <PillButton look="quiet" onClick={() => void copy()}>
            {copied === summary ? 'Copied' : 'Copy summary'}
          </PillButton>
          <PillButton look="quiet" onClick={tools.writeAgain}>
            {tools.isWriting ? 'Writing…' : 'Write it again'}
          </PillButton>
        </div>
      </div>
    </div>
  );
}
