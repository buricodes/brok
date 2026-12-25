import { cn } from '@/lib/cn.ts';
import type { Category } from '../categories.ts';

export function Swatch({ of: { id, color } }: { of: Category }) {
  const isAway = id === 'away';
  return (
    <span
      className={cn('inline-block size-8 flex-none rounded-mark', isAway && 'away-swatch')}
      style={isAway ? undefined : { background: color }}
    />
  );
}

const CHIP =
  'inline-flex h-24 items-center gap-6 rounded-pill bg-quiet-fill ps-8 pe-9 text-day-mini font-medium whitespace-nowrap text-chip-text';

export function CategoryName({ of: category }: { of: Category }) {
  return (
    <span className={CHIP}>
      <Swatch of={category} />
      {category.name}
    </span>
  );
}

interface CategoryChipProps {
  of: Category;
  onPoint: (id: string) => void;
}

export function CategoryChip({ of: category, onPoint }: CategoryChipProps) {
  return (
    <button
      type="button"
      onMouseEnter={() => onPoint(category.id)}
      onMouseLeave={() => onPoint('')}
      className={cn(
        CHIP,
        'transition-[background-color,color] duration-150 ease-[ease] hover:bg-chip-lit hover:text-chip-text-lit active:scale-97',
      )}
    >
      <Swatch of={category} />
      {category.name}
    </button>
  );
}
