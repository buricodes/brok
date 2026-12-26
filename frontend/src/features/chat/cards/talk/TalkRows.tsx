import type { CSSProperties, ReactNode } from 'react';
import type { TalkJob, TalkMoment } from '@shared/talks.ts';
import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import type { ChatAround } from '../../chat.ts';
import { CardButton } from '../shared/CardButton.tsx';

const ROW =
  'flex min-h-58 w-full items-center gap-13 border-0 border-solid border-rule py-8 text-start group-data-new/found:animate-bill-row';

const placed = (place: number) => ({ '--place': place }) as CSSProperties;
const rowLook = (place: number) => cn(ROW, place > 0 && 'border-t');

interface TalkRowsProps {
  moments: TalkMoment[];
  jobs: TalkJob[];
  line: number;
  around: ChatAround;
  onPlay: (line: number) => void;
}

export const TalkRows = ({ moments, jobs, line, around, onPlay }: TalkRowsProps) => (
  <ul className="m-0 list-none p-0">
    {moments.map((moment, place) => (
      <li key={`moment ${place}`}>
        <button
          type="button"
          aria-current={moment.line === line}
          style={placed(place)}
          className={rowLook(place)}
          onClick={() => onPlay(moment.line)}
        >
          <Words title={moment.text} more={moment.more} isOn={moment.line === line} />
        </button>
      </li>
    ))}
    {jobs.map((job, place) => (
      <li key={job.id} style={placed(moments.length + place)} className={rowLook(moments.length + place)}>
        <Words title={job.title} />
        <JobState job={job} around={around} />
      </li>
    ))}
  </ul>
);

const Words = ({ title, more, isOn }: { title: string; more?: string; isOn?: boolean }) => (
  <span className={cn('talk-row-motion min-w-0 flex-1 wrap-anywhere', isOn && 'translate-x-8')}>
    <b className={cn('block font-semibold', isOn ? 'text-pink-soft' : 'text-text')}>{title}</b>
    {more && <small className="block text-detail text-dim">{more}</small>}
  </span>
);

const Quiet = ({ children }: { children: ReactNode }) => (
  <span className="flex flex-none items-center gap-9 text-detail text-dim">{children}</span>
);

function JobState({ job: { state, row }, around }: { job: TalkJob; around: ChatAround }) {
  const { bot, mainBot, tools } = around;
  if (state === 'working')
    return (
      <Quiet>
        <span className="size-20 animate-talk-hop">
          <TeamFace mate={bot} mainBot={mainBot} size={20} />
        </span>
        Looking it up now
      </Quiet>
    );
  if (!row) return <Quiet>{state === 'failed' ? 'That did not work' : 'Done'}</Quiet>;
  return (
    <CardButton look="primary" onClick={() => tools.showRow(row)}>
      Read it
    </CardButton>
  );
}
