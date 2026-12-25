import type { Ref } from 'react';
import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import { FinderIcon } from './FinderIcon.tsx';
import { markWords } from './ranking.ts';
import type { Thing } from './things.ts';

interface ResultsProps {
  ref: Ref<HTMLDivElement>;
  things: Thing[];
  mainBot: string;
  typed: string;
  at: number;
  onPoint: (place: number) => void;
  onChoose: (thing: Thing) => void;
}

export function Results({ ref, things, mainBot, typed, at, onPoint, onChoose }: ResultsProps) {
  return (
    <div
      ref={ref}
      id="finder-results"
      role="listbox"
      aria-label="Results"
      className="min-h-0 scroll-pt-32 scroll-pb-8 overflow-y-auto overscroll-contain"
    >
      {things.map((thing, place) => {
        const isFirst = thing.group !== things[place - 1]?.group && thing.group !== 'Ask';
        return [
          isFirst && (
            <div key={thing.group} role="presentation" className="px-14 pt-11 pb-4 text-label text-axis">
              {thing.group}
            </div>
          ),
          <div
            key={place}
            id={`finder-${place}`}
            role="option"
            aria-selected={place === at}
            onPointerMove={event => {
              if (place !== at && (event.movementX || event.movementY)) onPoint(place);
            }}
            onClick={() => onChoose(thing)}
            className={cn(
              'flex min-h-44 cursor-pointer items-center gap-12 rounded-row px-14 py-6 text-control font-medium',
              place === at && 'bg-finder-chosen',
            )}
          >
            <Result thing={thing} mainBot={mainBot} typed={typed} />
          </div>,
        ];
      })}
    </div>
  );
}

function Result({ thing, mainBot, typed }: Pick<ResultsProps, 'mainBot' | 'typed'> & { thing: Thing }) {
  const { bot, icon = 'go', name, note, isPlain } = thing;
  return (
    <>
      {bot ? (
        <span className="size-26 flex-none">
          <TeamFace mate={bot} mainBot={mainBot} size={26} />
        </span>
      ) : (
        <span aria-hidden="true" className="grid size-26 flex-none place-items-center text-text-soft">
          <FinderIcon name={icon} className="size-18" />
        </span>
      )}
      <span title={name} className="min-w-0 flex-1 truncate">
        {isPlain ? name : <Marked name={name} typed={typed} />}
      </span>
      {note && (
        <small className="max-w-finder-note flex-none truncate text-action leading-20 font-normal text-axis">
          {note}
        </small>
      )}
    </>
  );
}

const Marked = ({ name, typed }: { name: string; typed: string }) =>
  markWords(name, typed).map(({ text, isMarked }, place) =>
    isMarked ? (
      <mark key={place} className="bg-transparent text-pink-soft">
        {text}
      </mark>
    ) : (
      text
    ),
  );
