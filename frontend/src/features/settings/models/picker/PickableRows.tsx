import { useEffect, useRef, type PropsWithChildren } from 'react';
import type { BrainWish, Models } from '@shared/models.ts';
import { cn } from '@/lib/cn.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { useEscape } from '@/lib/useEscape.ts';
import { firstOption, moveFocus } from './moveFocus.ts';
import { PickerContent } from './PickerContent.tsx';
import type { Picker } from './usePicker.ts';

const SETTLE_MS = 60;

interface PickableRowsProps extends PropsWithChildren {
  models: Models;
  picker: Picker;
  isOpen: boolean;
  onChoose: (target: string, brain: BrainWish | null) => void;
  onAddKey: () => void;
}

export function PickableRows({ models, picker, isOpen, onChoose, onAddKey, children }: PickableRowsProps) {
  const panel = useRef<HTMLDivElement>(null);
  const { target, top, close } = picker;
  useEscape(isOpen, close);
  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => {
      if (!panel.current) return;
      panel.current.scrollIntoView({ block: 'nearest', behavior: prefersLessMotion() ? 'auto' : 'smooth' });
      firstOption(panel.current)?.focus({ preventScroll: true });
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [isOpen, target]);

  function choose(brain: BrainWish | null) {
    close();
    onChoose(target, brain);
  }

  return (
    <div className="relative mt-6">
      {children}
      <div
        ref={panel}
        role="dialog"
        aria-label="Choose a model"
        inert={!isOpen}
        onKeyDown={moveFocus}
        style={{ top }}
        className={cn(
          'absolute end-0 z-8 grid w-[min(520px,100%)] grid-cols-[120px_minmax(0,1fr)] rounded-panel bg-popover shadow-popover roomy:grid-cols-[168px_minmax(0,1fr)]',
          'origin-[calc(100%-60px)_0]',
          isOpen
            ? 'popover-open-motion scale-100 opacity-100'
            : 'popover-motion invisible scale-97 opacity-0',
        )}
      >
        {isOpen && (
          <PickerContent key={target} models={models} target={target} onChoose={choose} onAddKey={onAddKey} />
        )}
      </div>
    </div>
  );
}
