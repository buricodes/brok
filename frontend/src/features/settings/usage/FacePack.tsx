import { useState } from 'react';
import type { Work } from '@shared/usage.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { botNamed } from './botNamed.ts';
import { percent } from './format.ts';
import { CHOSEN_RADIUS, LARGEST, seatFaces } from './seating.ts';

export interface Ranked {
  id: string;
  amount: number;
}
interface FacePackProps {
  work: Work;
  ranking: Ranked[];
  all: number;
  chosen: string;
  onChoose: (id: string) => void;
}

const radiiOf = (ranking: Ranked[]) => {
  const most = ranking[0]?.amount ?? 1;
  return Object.fromEntries(
    ranking.map(({ id, amount }) => [id, Math.min(LARGEST, Math.sqrt(amount / most) * CHOSEN_RADIUS)]),
  );
};

function useSeating(ranking: Ranked[], chosen: string) {
  const key = ranking.map(({ id, amount }) => id + amount).join();
  const [last, setLast] = useState(() => ({ key, seating: seatFaces(radiiOf(ranking), chosen) }));
  if (last.key === key && last.seating.chosen === chosen) return last.seating;
  const next = { key, seating: seatFaces(radiiOf(ranking), chosen, last.seating) };
  setLast(next);
  return next.seating;
}

export function FacePack({ work, ranking, all, chosen, onChoose }: FacePackProps) {
  const { seats } = useSeating(ranking, chosen);
  const amounts = new Map(ranking.map(({ id, amount }) => [id, amount]));
  const inFixedOrder = Object.values(seats).sort((a, b) => (a.id < b.id ? -1 : 1));
  return (
    <div className="relative h-300">
      {inFixedOrder.map(({ id, radius, x, y }) => {
        const bot = botNamed(work, id);
        const size = `${(radius * 2).toFixed(1)}px`;
        const isChosen = id === chosen;
        return (
          <button
            key={id}
            type="button"
            aria-label={`${bot.name}, ${percent(((amounts.get(id) ?? 0) / all) * 100)}`}
            aria-pressed={isChosen}
            onClick={() => onChoose(id)}
            style={{
              width: size,
              height: size,
              transform: `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`,
            }}
            className={cn(
              'absolute top-1/2 left-1/2 grid place-items-center rounded-half',
              'after:absolute after:inset-[min(0px,calc((100%-32px)/2))]',
              '*:transition-[scale] *:duration-150 *:ease-out active:*:scale-96',
              isChosen ? 'face-motion-chosen z-1' : 'face-motion brightness-60 hover:brightness-85',
            )}
          >
            <Face bot={bot} mainBot={work.main} place="u" />
          </button>
        );
      })}
    </div>
  );
}
