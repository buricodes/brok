import { useEffect, useRef, useState } from 'react';
import type { Meeting } from '@shared/meetings.ts';
import { cn } from '@/lib/cn.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { useStore } from '@/lib/Store.ts';
import { COLUMN, SECOND_COLUMN } from '../columns.tsx';
import { recording } from '../recording.ts';
import { SaidLine } from '../SaidLine.tsx';
import { clock } from '../words.ts';
import { lineAt } from './noteWords.ts';
import { PlayBar } from './PlayBar.tsx';
import { SpeakerName } from './SpeakerName.tsx';

const ABOVE_THE_LINE = 150;

function useFollowedLine(lines: Meeting['lines']) {
  const box = useRef<HTMLElement>(null);
  const { at, moves } = useStore(recording);
  const heard = at === null ? null : lineAt(lines, at);
  useEffect(() => {
    const line = box.current?.querySelector<HTMLElement>(`[data-line="${heard}"]`);
    if (!line) return;
    const behavior = prefersLessMotion() ? 'auto' : 'smooth';
    box.current?.scrollTo({ top: line.offsetTop - ABOVE_THE_LINE, behavior });
  }, [heard, moves]);
  return { box, heard };
}

export function Transcript({ meeting, isFresh }: { meeting: Meeting; isFresh: boolean }) {
  const { lines } = meeting;
  const { box, heard } = useFollowedLine(lines);
  const [naming, setNaming] = useState<number | null>(null);
  return (
    <section
      ref={box}
      aria-label="Transcript"
      className={cn(COLUMN, SECOND_COLUMN, 'px-28 py-24', isFresh && 'animate-show-late')}
    >
      {lines.length ? (
        <PlayBar meeting={meeting} />
      ) : (
        <p className="m-0 text-pretty text-dim">Nothing was said out loud.</p>
      )}
      {lines.map((line, place) => (
        <SaidLine
          key={place}
          place={place}
          isHeard={heard === place}
          heading={
            <>
              <SpeakerName
                meeting={meeting}
                line={line}
                isNaming={naming === place}
                onName={isNaming => setNaming(isNaming ? place : null)}
              />
              <span className="font-normal whitespace-nowrap text-dim tabular-nums">{clock(line.at)}</span>
            </>
          }
        >
          {line.text}
        </SaidLine>
      ))}
    </section>
  );
}
