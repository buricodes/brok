import type { Sky } from '@shared/handyCards.ts';

const CLOUD = 'M7 15a4 4 0 0 1-.5-7.950a5.500 5.500 0 0 1 10.600-.8A4.400 4.400 0 0 1 17 15';
const SHAPES: Record<Sky, string> = {
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600l1.400 1.400M17 17l1.400 1.400M5.600 18.400l1.400-1.400M17 7l1.400-1.400',
  cloud: 'M7 18.500a4 4 0 0 1-.5-7.950a5.500 5.500 0 0 1 10.600-.8A4.400 4.400 0 0 1 17 18.500z',
  fog: 'M4 8h12M8 12h12M4 16h12',
  rain: `${CLOUD}M9 17.500l-1 3M13 17.500l-1 3M17 17.500l-1 3`,
  snow: `${CLOUD}M8 18.500h.01M12 18.500h.01M16 18.500h.01M10 21h.01M14 21h.01`,
  storm: `${CLOUD}M13 12l-3 4.500h4l-3 4.500`,
};

export const SkyIcon = ({ sky }: { sky: Sky }) => (
  <svg
    viewBox="0 0 24 24"
    aria-hidden="true"
    className="size-17 flex-none fill-none stroke-current"
    strokeWidth="1.7"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={SHAPES[sky]} />
  </svg>
);
