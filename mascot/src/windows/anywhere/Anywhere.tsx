import { useStore } from '@/lib/Store.ts';
import { useState } from 'react';
import { ContextMenuLayer } from '@/components/contextMenu/ContextMenu.tsx';
import { AnywhereDesk, type DeskState } from './AnywhereDesk.ts';
import { ResultPanel } from './ResultPanel.tsx';
import { SendCard } from './sendCard/SendCard.tsx';
import { SentPill } from './sendCard/SentPill.tsx';
import { SnippetPanel } from './SnippetPanel.tsx';
import { StatusPill } from './StatusPill.tsx';
import { useDeskEvents } from './useDeskEvents.ts';

export function Anywhere() {
  const [desk] = useState(() => new AnywhereDesk());
  const state = useStore(desk);
  useDeskEvents(desk);
  return (
    <>
      <Content desk={desk} state={state} />
      <ContextMenuLayer />
    </>
  );
}

function Content({
  desk,
  state: { turn, showing, isLeaving, isSwap, fault },
}: {
  desk: AnywhereDesk;
  state: DeskState;
}) {
  if (!showing) return null;
  const shared = { isLeaving, onLeave: desk.leave };
  switch (showing.kind) {
    case 'pill':
      return <StatusPill key={turn} pill={showing} isSwap={isSwap} {...shared} />;
    case 'result':
      return <ResultPanel key={turn} result={showing} {...shared} />;
    case 'snippet':
      return <SnippetPanel key={turn} snippet={showing} {...shared} />;
    case 'sent':
      return <SentPill key={turn} sent={showing} {...shared} />;
    case 'card':
      return <SendCard key={turn} card={showing} fault={fault} desk={desk} />;
    default:
      return null;
  }
}
