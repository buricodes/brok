import type { FinderIcon as ThingIcon } from './things.ts';

const LINES: Record<ThingIcon | 'glass', string> = {
  go: 'M5 12h13M13 6l6 6-6 6',
  add: 'M12 5v14M5 12h14',
  said: 'M5 5h14v11H10l-5 4z',
  glass: 'm16 16 4 4',
};

export const FinderIcon = ({ name, className }: { name: ThingIcon | 'glass'; className: string }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap={name === 'said' ? 'butt' : 'round'}
    strokeLinejoin={name === 'go' || name === 'said' ? 'round' : 'miter'}
    aria-hidden="true"
    className={className}
  >
    {name === 'glass' && <circle cx="11" cy="11" r="6.5" />}
    <path d={LINES[name]} />
  </svg>
);
