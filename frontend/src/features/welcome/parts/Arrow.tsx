import { cn } from '@/lib/cn.ts';

const DRAWINGS = {
  long: { size: 'size-18', box: 24, weight: 2.4, path: 'M4 12h15M13 6l6 6-6 6' },
  short: { size: 'size-17', box: 17, weight: 2.2, path: 'M3 8.5h11M9.5 4l4.5 4.5L9.5 13' },
};

export function Arrow({ look = 'long' }: { look?: keyof typeof DRAWINGS }) {
  const { size, box, weight, path } = DRAWINGS[look];
  return (
    <svg
      viewBox={`0 0 ${box} ${box}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn(
        size,
        'flex-none transition-transform duration-260 ease-out group-hover/button:translate-x-3',
      )}
    >
      <path d={path} />
    </svg>
  );
}
