import { useLayoutEffect, useRef, type KeyboardEvent } from 'react';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import type { OfferedBot } from '../bridge.ts';
import { hopFace } from './motion.ts';

const MOST_IN_A_LINE = 6;
const STEPS: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

interface BotPickerProps {
  bots: OfferedBot[];
  botId: string;
  onChoose: (id: string) => void;
  onStep: (id: string) => void;
}

export function BotPicker({ bots, botId, onChoose, onStep }: BotPickerProps) {
  const list = useRef<HTMLDivElement>(null);
  const shown = useRef(botId);

  useLayoutEffect(() => {
    const chosen = list.current?.querySelector<HTMLElement>('[aria-checked="true"]');
    chosen?.scrollIntoView({ block: 'nearest' });
    const face = chosen?.querySelector<HTMLElement>('.kf');
    if (face && shown.current !== botId) hopFace(face);
    shown.current = botId;
  }, [botId]);

  function step(event: KeyboardEvent<HTMLDivElement>) {
    const by = STEPS[event.key];
    if (!by) return;
    event.preventDefault();
    const now = bots.findIndex(({ id }) => id === botId);
    const place = (now + by + bots.length) % bots.length;
    const next = bots[place];
    if (!next) return;
    onStep(next.id);
    list.current?.querySelectorAll<HTMLElement>('[data-bot]')[place]?.focus();
  }

  return (
    <div
      ref={list}
      role="radiogroup"
      aria-label="Which Bot"
      onKeyDown={step}
      className={cn('bots', bots.length > MOST_IN_A_LINE && 'many')}
    >
      {bots.map(bot => (
        <button
          key={bot.id}
          type="button"
          role="radio"
          data-bot={bot.id}
          aria-label={bot.name}
          title={bot.name}
          aria-checked={bot.id === botId}
          tabIndex={bot.id === botId ? 0 : -1}
          onClick={() => onChoose(bot.id)}
          className={bot.paused ? 'asleep' : undefined}
        >
          <Face bot={bot} mainBot={bot.main ? bot.id : ''} size={30} isStill className="kf" />
        </button>
      ))}
    </div>
  );
}
