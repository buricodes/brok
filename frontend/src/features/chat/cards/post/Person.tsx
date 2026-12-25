import type { ReactNode } from 'react';
import type { AnsweredPost } from '@shared/postCard.ts';
import { cn } from '@/lib/cn.ts';
import type { ChatAround } from '../../chat.ts';

const TINTS = ['#2a6df4', '#8b4df0', '#c2377e', '#b4531f', '#1b8a5a', '#17808f'];
const OWN_TINT = '#3a3a3f';

const tintAt = (number: number) => TINTS[number % TINTS.length] ?? OWN_TINT;

interface LetterProps {
  name: string;
  tint: string;
}

const Letter = ({ name, tint }: LetterProps) => (
  <span
    aria-hidden="true"
    className="grid size-36 flex-none place-items-center rounded-half text-control leading-[inherit] font-mark text-white"
    style={{ background: tint }}
  >
    {[...name.replace(/^@/, '')][0]?.toUpperCase() ?? '?'}
  </span>
);

export const OwnPicture = ({ userName }: Pick<ChatAround, 'userName'>) => (
  <Letter name={userName || 'You'} tint={OWN_TINT} />
);

export function TheirPicture({ to, place }: { to: AnsweredPost; place?: number }) {
  const sum = [...to.handle].reduce((total, letter) => total + letter.charCodeAt(0), 0);
  return <Letter name={to.name} tint={tintAt(place ?? sum)} />;
}

export const PersonLine = ({ name, note }: { name: string; note: string }) => (
  <div className="flex min-w-0 items-baseline gap-6 leading-20">
    <b className="truncate font-semibold">{name}</b>
    {note && <span className="min-w-0 flex-initial truncate text-note leading-20 text-axis">{note}</span>}
  </div>
);

interface PostRowProps {
  picture: ReactNode;
  isConnected: boolean;
  flyPlace?: number;
  children: ReactNode;
}

const LINE_DOWN =
  "pb-18 before:absolute before:top-42 before:bottom-4 before:left-17 before:w-2 before:rounded-line before:bg-segment before:content-['']";

export const PostRow = ({ picture, isConnected, flyPlace, children }: PostRowProps) => (
  <div
    data-arrives="post"
    className={cn(
      'relative grid grid-cols-post gap-x-12',
      isConnected && LINE_DOWN,
      flyPlace !== undefined && 'animate-post-fly',
    )}
    style={{ '--place': flyPlace }}
  >
    {picture}
    <div>{children}</div>
  </div>
);
