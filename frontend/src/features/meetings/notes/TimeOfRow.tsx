import type { Meeting } from '@shared/meetings.ts';
import { useStore } from '@/lib/Store.ts';
import { Moment } from '../Moment.tsx';
import { recording } from '../recording.ts';
import { clock } from '../words.ts';
import { lineAt } from './noteWords.ts';

export function TimeOfRow({ meeting, at }: { meeting: Meeting; at: number }) {
  const { id, lines, audio } = meeting;
  const { at: heard } = useStore(recording);
  return (
    <Moment
      isChosen={heard !== null && lineAt(lines, heard) === lineAt(lines, at)}
      aria-label={`Go to ${clock(at)} in the transcript`}
      onClick={() => (audio ? recording.playFrom(id, at) : recording.moveTo(at))}
    >
      {clock(at)}
    </Moment>
  );
}
