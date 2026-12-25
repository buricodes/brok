import type { Brain } from '@shared/models.ts';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { makerLogo } from '@/lib/logos/makers.ts';
import { brainLogo } from './logos.ts';
import type { Picker } from './picker/usePicker.ts';

interface ModelPillProps {
  target: string;
  brain: Brain | null;
  isChanging: boolean;
  picker: Picker;
}

export function ModelPill({ target, brain, isChanging, picker }: ModelPillProps) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-expanded={picker.target === target}
      onClick={event => picker.toggle(target, event.currentTarget)}
      className="inline-flex h-34 max-w-320 flex-none items-center gap-8 rounded-field bg-field px-12 text-detail shadow-pill transition-[scale] duration-150 ease-out hover:bg-pill-hover active:scale-96"
    >
      <span
        className={cn(
          'label-motion inline-flex min-w-0 items-center gap-7',
          isChanging && '-translate-y-4 opacity-0 blur-[4px]',
        )}
      >
        {brain ? (
          <>
            <img src={makerLogo(brainLogo(brain))} width="15" height="15" alt="" />
            <span className="truncate">
              {`${brain.name} `}
              <span className="text-dim">{brain.where}</span>
            </span>
          </>
        ) : (
          <span>Same as the Bot</span>
        )}
      </span>
      <Icon name="chevron" className="size-11" />
    </button>
  );
}
