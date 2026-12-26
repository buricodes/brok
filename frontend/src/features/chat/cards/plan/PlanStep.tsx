import type { CSSProperties } from 'react';
import type { PlanItem } from '@shared/handyCards.ts';
import { Fold } from '@/components/Fold.tsx';
import { cn } from '@/lib/cn.ts';
import type { ChatAround } from '../../chat.ts';
import { OutsidePhoto } from '../shared/OutsidePhoto.tsx';
import { PlanActions } from './PlanActions.tsx';
import { SmallMap } from './SmallMap.tsx';

interface PlanStepProps {
  id: string;
  item: PlanItem;
  place: number;
  rowId: string;
  around: ChatAround;
  isChosen: boolean;
  onChoose: () => void;
}

export function PlanStep({ id, item, place, rowId, around, isChosen, onChoose }: PlanStepProps) {
  const { time, title, detail, spot, picture } = item;
  return (
    <li
      id={id}
      style={{ '--place': place } as CSSProperties}
      className={cn('plan-stop relative pb-16 text-control', isChosen && 'plan-stop-on')}
    >
      <time className="absolute -inset-s-62 top-1 text-detail text-dim tabular-nums">{time}</time>
      <button type="button" aria-expanded={isChosen} onClick={onChoose} className="block w-full text-start">
        <b className={cn('tone-motion block font-semibold wrap-anywhere', isChosen && 'text-pink-soft')}>
          {title}
        </b>
        {detail && <span className="block text-dim wrap-anywhere">{detail}</span>}
      </button>
      <Fold isOpen={isChosen}>
        {spot && <SmallMap spot={spot} />}
        {picture && !spot && (
          <OutsidePhoto address={picture} name={title} className="mt-8 size-52 rounded-half" />
        )}
        <PlanActions {...{ item, place, rowId, around }} />
      </Fold>
    </li>
  );
}
