import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import { GlidingPill } from './glide.ts';
import type { MenuDesk, MenuPageContent } from './MenuDesk.ts';
import { MenuRow } from './MenuRow.tsx';

export const rowIdOf = (menuId: number, index: number) => `menu-${menuId}-${index}`;

interface MenuPageProps {
  menuId: number;
  page: MenuPageContent;
  desk: MenuDesk;
}

export function MenuPage({ menuId, page, desk }: MenuPageProps) {
  const { hot, sure, isByKey } = desk.state;
  const { pill, list } = useGlidingPill(hot, isByKey);
  return (
    <div data-current-page="" className="relative">
      <MenuTitle title={page.title} onBack={desk.canGoBack ? desk.goBack : undefined} />
      <div ref={list} onPointerLeave={desk.leaveRows} className="context-menu-list">
        <div
          ref={pill}
          data-pill=""
          className={cn(
            'context-menu-pill',
            hot >= 0 && 'opacity-100',
            page.items[hot]?.risky ? 'bg-menu-pill-risky' : 'bg-menu-pill',
          )}
        />
        {page.items.map((item, index) => (
          <MenuRow
            key={`${index} ${item.label}`}
            id={rowIdOf(menuId, index)}
            item={item}
            isHot={index === hot}
            isSure={index === sure}
            onPoint={() => desk.light(index)}
            onChoose={() => desk.choose(index)}
          />
        ))}
      </div>
    </div>
  );
}

export const LeavingPage = ({ page }: { page: MenuPageContent }) => (
  <div data-old-page="" inert className="pointer-events-none absolute inset-x-6 top-6">
    <MenuTitle title={page.title} />
    <div className="context-menu-list">
      {page.items.map((item, index) => (
        <MenuRow
          key={`${index} ${item.label}`}
          id=""
          item={item}
          isHot={false}
          isSure={false}
          onPoint={() => undefined}
          onChoose={() => undefined}
        />
      ))}
    </div>
  </div>
);

const TITLE = 'context-menu-title';

function MenuTitle({ title, onBack }: { title: string; onBack?: () => void }) {
  if (!title) return null;
  const words = <span className="truncate">{title}</span>;
  if (!onBack) return <div className={TITLE}>{words}</div>;
  return (
    <button type="button" tabIndex={-1} onClick={onBack} className={cn(TITLE, 'cursor-pointer')}>
      <svg
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="size-12 flex-none"
      >
        <path d="M7.5 2.5 4 6l3.5 3.5" />
      </svg>
      {words}
    </button>
  );
}

function useGlidingPill(hot: number, isByKey: boolean) {
  const pill = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const glider = useRef<GlidingPill>(null);
  const before = useRef(-1);
  useLayoutEffect(() => {
    if (!pill.current) return;
    const made = new GlidingPill(pill.current);
    glider.current = made;
    return () => made.stop();
  }, []);
  useLayoutEffect(() => {
    const row = list.current?.querySelectorAll<HTMLElement>('[role=menuitem]')[hot];
    if (row) glider.current?.moveTo(row.offsetTop, before.current < 0);
    if (row && isByKey) row.scrollIntoView({ block: 'nearest' });
    before.current = hot;
  }, [hot, isByKey]);
  return { pill, list };
}
