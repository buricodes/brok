import { useId, useState, type PointerEvent } from 'react';
import type { Plan } from '@shared/handyCards.ts';
import { cn } from '@/lib/cn.ts';
import type { ChatAround } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { PlanStep } from './PlanStep.tsx';
import { partsOf } from './planText.ts';

const SEEN_AFTER_MS = 2500;
const ROW = { withDetail: 56, plain: 36 };
const OPENED = { withMap: 150, plain: 48 };

export function PlanCard({ row, around }: CardProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const plan = row.b.message?.plan;
  if (!plan?.list.length) return null;
  return (
    <FoundFrame isNew={isNew}>
      <ShownPlan rowId={row.id} {...{ plan, around }} />
    </FoundFrame>
  );
}

interface ShownPlanProps {
  rowId: string;
  plan: Plan;
  around: ChatAround;
}

const hasMoved = ({ movementX, movementY }: PointerEvent) => !!(movementX || movementY);

function roomFor({ list }: Plan) {
  const rows = list.map(({ detail }) => (detail ? ROW.withDetail : ROW.plain));
  const opened = list.some(({ spot }) => spot) ? OPENED.withMap : OPENED.plain;
  return rows.reduce((sum, row) => sum + row, opened);
}

function ShownPlan({ rowId, plan, around }: ShownPlanProps) {
  const [chosen, setChosen] = useState(0);
  const id = useId();
  return (
    <div className="grid gap-x-48 gap-y-20 @plan:grid-cols-2">
      <p className="m-0 text-plan wrap-anywhere">
        {partsOf(plan).map((part, order) =>
          typeof part === 'string' ? (
            part
          ) : (
            <button
              key={order}
              type="button"
              aria-pressed={part.place === chosen}
              aria-controls={`${id}-${part.place}`}
              onPointerMove={event => hasMoved(event) && setChosen(part.place)}
              onClick={() => setChosen(part.place)}
              className={cn(
                'plan-word inline rounded-bar text-start',
                part.place === chosen ? 'text-pink-soft shadow-plan-chosen' : 'shadow-plan-word',
              )}
            >
              {part.words}
            </button>
          ),
        )}
      </p>
      <ol style={{ minHeight: roomFor(plan) }} className="plan-line relative m-0 list-none p-0 ps-62">
        {plan.list.map((item, place) => (
          <PlanStep
            key={place}
            id={`${id}-${place}`}
            {...{ item, place, around, rowId }}
            isChosen={place === chosen}
            onChoose={() => setChosen(place)}
          />
        ))}
      </ol>
    </div>
  );
}
