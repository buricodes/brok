import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { makerLogo } from '@/lib/logos/makers.ts';

interface OptionButtonProps {
  name: string;
  note?: string;
  logo?: string;
  isChosen?: boolean;
  isOff?: boolean;
  isQuiet?: boolean;
  onClick: () => void;
}

export function OptionButton({ name, note, logo, isChosen, isOff, isQuiet, onClick }: OptionButtonProps) {
  return (
    <button
      type="button"
      disabled={isOff}
      onClick={onClick}
      className={cn(
        'flex min-h-44 w-full items-center gap-10 rounded-button px-10 py-6 enabled:hover:bg-chip-hover',
        'disabled:cursor-default disabled:text-disabled',
        isQuiet && 'text-dim',
      )}
    >
      {logo && (
        <img src={makerLogo(logo)} width="18" height="18" alt="" className={cn(isOff && 'opacity-45')} />
      )}
      <span className="min-w-0 flex-1 wrap-anywhere">
        {name}
        {note && <small className="block text-label text-dim">{note}</small>}
      </span>
      {isChosen && <Icon name="tick" className="size-16" />}
    </button>
  );
}
