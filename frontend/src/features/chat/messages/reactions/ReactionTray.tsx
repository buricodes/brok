import { useEffect, useEffectEvent, useRef, type KeyboardEvent } from 'react';
import { REACTIONS, type Emoji } from '@shared/reactions.ts';
import { cn } from '@/lib/cn.ts';

interface ReactionTrayProps {
  chosen?: Emoji;
  onChoose: (emoji: Emoji) => void;
  onLeave: () => void;
}

const STEPS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

export function ReactionTray({ chosen, onChoose, onLeave }: ReactionTrayProps) {
  const tray = useRef<HTMLDivElement>(null);

  const leave = useEffectEvent(onLeave);
  useEffect(() => {
    tray.current?.querySelector('button')?.focus({ preventScroll: true });
    const leaveFrom = ({ target }: PointerEvent) => {
      if (target instanceof Node && !tray.current?.contains(target)) leave();
    };
    document.addEventListener('pointerdown', leaveFrom);
    return () => document.removeEventListener('pointerdown', leaveFrom);
  }, []);

  function press(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      return onLeave();
    }
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const buttons = [...(tray.current?.querySelectorAll('button') ?? [])];
    const at = buttons.findIndex(button => button === document.activeElement);
    buttons.at((at + step) % buttons.length)?.focus();
  }

  return (
    <div
      ref={tray}
      role="group"
      aria-label="React"
      onKeyDown={press}
      className="relative z-10 flex w-fit origin-top-left animate-tray gap-2 rounded-pill bg-tray p-5 shadow-tray"
    >
      {REACTIONS.map(({ emoji, name }, place) => (
        <button
          key={emoji}
          type="button"
          aria-label={name}
          aria-pressed={chosen === emoji}
          title={name}
          onClick={() => onChoose(emoji)}
          style={{ animationDelay: `${place * 28}ms` }}
          className={cn(
            'reaction-motion grid size-40 animate-reaction-pop place-items-center rounded-half text-reaction',
            chosen === emoji && 'bg-fill-strong',
          )}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
