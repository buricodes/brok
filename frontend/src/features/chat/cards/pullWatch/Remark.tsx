import type { PullRemark } from '@shared/pullWatch.ts';
import { cn } from '@/lib/cn.ts';
import { momentInWords } from '@/lib/times.ts';
import { OutsidePhoto } from '../shared/OutsidePhoto.tsx';

interface RemarkProps {
  remark: PullRemark;
  isNew: boolean;
}

export const Remark = ({ remark: { who, picture, isYou, at, text }, isNew }: RemarkProps) => (
  <li
    className={cn(
      'mt-12 grid max-w-remark grid-cols-remark gap-10 text-control motion-reduce:animate-none',
      isNew && 'animate-remark',
    )}
  >
    <OutsidePhoto address={picture} name={who} className="size-24 rounded-half text-note" />
    <div className="min-w-0">
      <b className="font-semibold wrap-anywhere">{isYou ? 'You' : who}</b>{' '}
      <time dateTime={new Date(at).toISOString()} className="text-detail text-axis">
        {momentInWords(at)}
      </time>
      <p className="m-0 wrap-anywhere">{text}</p>
    </div>
  </li>
);
