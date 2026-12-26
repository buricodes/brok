import { useState } from 'react';
import type { Bills } from '@shared/foundMail.ts';
import { Icon } from '@/components/Icon.tsx';
import { allOf, startOfSentence } from '@/lib/fewInWords.ts';
import type { CardProps } from '../Card.tsx';
import type { ChatAround } from '../../chat.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { BillBar } from './BillBar.tsx';
import { BillRow } from './BillRow.tsx';
import { nextDue } from './billWords.ts';
import { BillSum } from './BillSum.tsx';
import { useBills, type BillTools } from './useBills.ts';

const SEEN_AFTER_MS = 3500;

export function BillsCard({ row, around }: CardProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const bills = row.b.message?.bills;
  if (!bills?.list.length) return null;
  return (
    <FoundFrame isNew={isNew}>
      <ShownBills rowId={row.id} bills={bills} around={around} />
    </FoundFrame>
  );
}

interface ShownBillsProps {
  rowId: string;
  bills: Bills;
  around: ChatAround;
}

function ShownBills({ rowId, bills: { title, list }, around }: ShownBillsProps) {
  const [pointed, setPointed] = useState<number | null>(null);
  const [now] = useState(() => Date.now());
  const tools = useBills(rowId, list, around);
  const hasManyCurrencies = new Set(list.map(({ currency }) => currency)).size > 1;
  const next = nextDue(list, now);
  const bill = pointed === null ? undefined : list[pointed];
  const lookOf = (place: number) => {
    if (pointed === null) return 'still';
    return pointed === place ? 'pointed' : 'other';
  };
  return (
    <div onPointerLeave={() => setPointed(null)}>
      <p className="m-0 truncate text-dim">{bill ? bill.sender : title}</p>
      <BillSum bills={list} pointed={bill} />
      <BillBar bills={list} lookOf={lookOf} onPoint={setPointed} onOpen={around.tools.openFile} />
      <ul className="m-0 list-none p-0">
        {list.map((each, place) => (
          <BillRow
            key={place}
            {...{ place, now }}
            bill={each}
            look={lookOf(place)}
            hasCurrency={hasManyCurrencies}
            isNext={!!each.due && each.due === next}
            isSaved={!!each.file && tools.savedFiles.has(each.file)}
            onPoint={() => setPointed(place)}
            onSave={() => each.file && void tools.saveOne(each.file)}
          />
        ))}
      </ul>
      <BillActions count={list.length} tools={tools} />
    </div>
  );
}

function BillActions({ count, tools }: { count: number; tools: BillTools }) {
  const { savedFiles, files, saveAll, forward, isBusy } = tools;
  return (
    <div className="mt-14 flex min-h-32 flex-wrap items-center gap-8">
      {files.length > 0 && files.every(file => savedFiles.has(file)) && (
        <span role="status" className="flex animate-lift-quick items-center gap-6 pe-8 text-pink-soft">
          <Icon name="tick" className="size-16" />
          {`${startOfSentence(allOf(files.length))} ${files.length === 1 ? 'is' : 'are'} in Downloads`}
        </span>
      )}
      {files.some(file => !savedFiles.has(file)) && (
        <CardButton look="primary" onClick={saveAll} disabled={isBusy('save')}>
          {`Save ${allOf(files.length)}`}
        </CardButton>
      )}
      <CardButton onClick={forward} disabled={isBusy('forward')}>
        {`Forward ${count === 1 ? 'it' : 'them'} to my accountant`}
      </CardButton>
    </div>
  );
}
