import { cn } from '@/lib/cn.ts';

const LINES = [18, 26, 23, 26, 19, 25];

interface PasteSheetProps {
  isNew?: boolean;
  corner: string;
}

export const PasteSheet = ({ isNew, corner }: PasteSheetProps) => (
  <span
    aria-hidden="true"
    className={cn(
      'relative h-50 w-40 flex-none overflow-hidden rounded-small bg-paper after:absolute after:top-0 after:right-0 after:size-12 after:content-[""]',
      corner,
      isNew && 'origin-bottom-left animate-paper-in motion-reduce:animate-none',
    )}
  >
    {LINES.map((width, place) => (
      <i
        key={place}
        className={cn(
          'absolute left-7 h-2 origin-left rounded-line bg-paper-line',
          isNew && 'animate-paper-line motion-reduce:animate-none',
        )}
        style={{ top: 10 + place * 6, width, '--place': place }}
      />
    ))}
  </span>
);
