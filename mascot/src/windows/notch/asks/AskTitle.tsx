import type { PendingItem } from '@shared/notch.ts';
import { titleParts } from './asks.ts';

export function AskTitle({ item }: { item: PendingItem }) {
  const [middle, end] = titleParts(item);
  return (
    <>
      {item.botName} {middle} <span className="sf text-[1.18em]">{end}</span>
    </>
  );
}
