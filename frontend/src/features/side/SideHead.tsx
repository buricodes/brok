import { useLayoutEffect, useRef } from 'react';
import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import type { SideBot, SideTab } from './sidePanel.ts';

const TABS: [tab: SideTab, name: string][] = [
  ['info', 'Details'],
  ['background', 'Background'],
  ['library', 'Library'],
  ['computer', 'Computer'],
];

interface TabsProps {
  tab: SideTab;
  onTab: (tab: SideTab) => void;
}

export function SideHead({ bot, mainBot, ...tabs }: TabsProps & { bot: SideBot; mainBot: string }) {
  return (
    <div className="mb-18 flex flex-col items-center gap-10">
      <div className="size-72 flex-none">
        <TeamFace mate={bot} mainBot={mainBot} size={72} />
      </div>
      <b className="text-heading leading-22 font-semibold">{bot.name}</b>
      {!bot.isRoom && <Tabs {...tabs} />}
    </div>
  );
}

function Tabs({ tab, onTab }: TabsProps) {
  const pill = useSlidingPill(tab);
  return (
    <div role="tablist" className="relative inline-flex items-center gap-2 rounded-pill p-3">
      <span
        ref={pill}
        aria-hidden="true"
        className="tab-pill-motion absolute top-3 left-0 h-28 rounded-pill bg-fill motion-reduce:transition-none"
      />
      {TABS.map(([name, words]) => (
        <button
          key={name}
          type="button"
          role="tab"
          aria-selected={name === tab}
          onClick={() => onTab(name)}
          className={cn(
            'relative z-1 h-28 rounded-pill px-11 text-detail leading-22 transition-colors duration-250 ease-calm motion-reduce:transition-none',
            name === tab ? 'text-text' : 'text-text-quiet hover:text-text-soft',
          )}
        >
          {words}
        </button>
      ))}
    </div>
  );
}

function useSlidingPill(tab: SideTab) {
  const pill = useRef<HTMLSpanElement>(null);
  const isPlaced = useRef(false);
  useLayoutEffect(() => {
    const shape = pill.current;
    const chosen = shape?.parentElement?.querySelector<HTMLElement>('[aria-selected=true]');
    if (!shape || !chosen) return;
    if (!isPlaced.current) shape.style.transition = 'none';
    shape.style.transform = `translateX(${chosen.offsetLeft}px)`;
    shape.style.width = `${chosen.offsetWidth}px`;
    if (isPlaced.current) return;
    shape.getBoundingClientRect();
    shape.style.transition = '';
    isPlaced.current = true;
  }, [tab]);
  return pill;
}
