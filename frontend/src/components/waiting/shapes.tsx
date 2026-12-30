import type { PropsWithChildren } from 'react';
import { cn } from '@/lib/cn.ts';

const WORD_LOOKS = {
  small: 'h-7 rounded-pill',
  regular: 'h-8 rounded-pill',
  title: 'h-9 rounded-pill',
  figure: 'h-20 rounded-small',
  hero: 'h-26 rounded-small',
};

interface WordsProps {
  sizes: number[];
  look?: keyof typeof WORD_LOOKS;
  className?: string;
}

export function Words({ sizes, look = 'regular', className }: WordsProps) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full animate-waiting-shown items-center gap-5 overflow-hidden align-middle',
        className,
      )}
    >
      {sizes.map((width, place) => (
        <i
          key={place}
          style={{ width }}
          className={cn('block shrink-0 breathes bg-fill', WORD_LOOKS[look])}
        />
      ))}
    </span>
  );
}

interface SizedShapeProps {
  size: number;
  className?: string;
}

export const RoundShape = ({ size, className }: SizedShapeProps) => (
  <i
    style={{ width: size, height: size }}
    className={cn(
      'grid flex-none animate-waiting-shown place-items-center rounded-half bg-shape-soft',
      className,
    )}
  >
    <i className="block size-1/2 breathes rounded-half bg-fill" />
  </i>
);

export const SquareShape = ({ size, className }: SizedShapeProps) => (
  <i
    style={{ width: size, height: size }}
    className={cn(
      'grid flex-none animate-waiting-shown place-items-center rounded-button bg-shape-soft',
      className,
    )}
  >
    <i className="block size-2/5 breathes rounded-bar bg-fill" />
  </i>
);

export const RingShape = ({ size, className }: SizedShapeProps) => (
  <i
    style={{ width: size, height: size }}
    className={cn('inline-block flex-none animate-waiting-shown rounded-half shadow-shape-ring', className)}
  />
);

interface ButtonShapeProps {
  width: number;
  isPill?: boolean;
  className?: string;
}
const BUTTON_SIDES = 28;

export const ButtonShape = ({ width, isPill, className }: ButtonShapeProps) => (
  <i
    style={{ width }}
    className={cn(
      'inline-grid h-32 flex-none animate-waiting-shown place-items-center bg-shape-soft align-middle',
      isPill ? 'rounded-pill' : 'rounded-field',
      className,
    )}
  >
    <i style={{ width: width - BUTTON_SIDES }} className="block h-8 breathes rounded-pill bg-fill" />
  </i>
);

export const SwitchShape = () => (
  <i className="block h-24 w-40 flex-none animate-waiting-shown rounded-pill bg-shape-soft p-4">
    <i className="block size-16 breathes rounded-half bg-fill" />
  </i>
);

export const SliderShape = ({ className }: { className?: string }) => (
  <i className={cn('relative block h-17 flex-none animate-waiting-shown', className)}>
    <i className="absolute inset-x-0 top-6 h-5 rounded-pill bg-shape-soft" />
    <i className="absolute start-0 top-6 h-5 w-2/5 breathes rounded-pill bg-fill" />
    <i className="absolute start-2/5 top-0 size-17 -translate-x-1/2 breathes rounded-half bg-fill" />
  </i>
);

interface FieldShapeProps {
  words: number[] | string;
  className?: string;
}

export const FieldShape = ({ words, className }: FieldShapeProps) => (
  <i
    className={cn(
      'flex h-34 min-w-0 animate-waiting-shown items-center overflow-hidden rounded-field bg-shape-field px-11 shadow-shape-field',
      className,
    )}
  >
    {typeof words === 'string' ? (
      <span className="truncate not-italic text-dim">{words}</span>
    ) : (
      <Words sizes={words} />
    )}
  </i>
);

export const TrackShape = ({ className, children }: PropsWithChildren<{ className?: string }>) => (
  <i
    className={cn(
      'relative block w-full animate-waiting-shown overflow-hidden rounded-mark bg-shape-soft',
      className,
    )}
  >
    {children}
  </i>
);

export const ShapeRow = ({ row, children }: PropsWithChildren<{ row: number }>) => (
  <div style={{ '--row': row }} className="contents">
    {children}
  </div>
);
