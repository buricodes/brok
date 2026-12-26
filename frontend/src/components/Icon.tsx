import type { ReactNode } from 'react';

type IconName =
  | 'search'
  | 'find'
  | 'forward'
  | 'mail'
  | 'calendar'
  | 'chevron'
  | 'tick'
  | 'key'
  | 'pin'
  | 'close'
  | 'more'
  | 'cross'
  | 'back'
  | 'comment'
  | 'save'
  | 'dots'
  | 'letter'
  | 'openLetter'
  | 'bin'
  | 'send'
  | 'sun'
  | 'moon';

interface Drawing {
  box: number;
  weight: number;
  shape: ReactNode;
}

const DRAWINGS: Record<IconName, Drawing> = {
  search: {
    box: 24,
    weight: 2,
    shape: (
      <>
        <circle cx="11" cy="11" r="7" />
        <path d="m20 20-3.5-3.5" />
      </>
    ),
  },
  sun: {
    box: 24,
    weight: 1.8,
    shape: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path
          d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.400 1.400M5.6 18.400 7 17M17 7l1.400-1.400"
          strokeLinecap="round"
        />
      </>
    ),
  },
  moon: {
    box: 24,
    weight: 1.8,
    shape: <path d="M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500z" strokeLinejoin="round" />,
  },
  find: {
    box: 16,
    weight: 1.6,
    shape: (
      <>
        <circle cx="7" cy="7" r="4.5" />
        <path d="m10.5 10.5 3 3" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  forward: {
    box: 24,
    weight: 2.4,
    shape: <path d="M4 12h15M13 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />,
  },
  mail: {
    box: 24,
    weight: 1.8,
    shape: <path d="M4 6h16v12H4zM4 7l8 6 8-6" strokeLinecap="round" strokeLinejoin="round" />,
  },
  calendar: {
    box: 24,
    weight: 1.8,
    shape: <path d="M5 6h14v14H5zM5 10h14M9 3v4M15 3v4" strokeLinecap="round" strokeLinejoin="round" />,
  },
  key: {
    box: 24,
    weight: 1.8,
    shape: (
      <>
        <circle cx="8" cy="15" r="4" />
        <path d="m11 12 8-8M16 7l3 3" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  pin: {
    box: 24,
    weight: 1.8,
    shape: (
      <>
        <path d="M9 4h6l-1 6 3 3v2H7v-2l3-3z" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M12 15v5" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  tick: {
    box: 16,
    weight: 2,
    shape: (
      <path
        d="m3.5 8.5 3 3 6-6.5"
        pathLength="1"
        strokeDasharray="1"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="animate-tick"
      />
    ),
  },
  close: {
    box: 16,
    weight: 1.8,
    shape: <path d="m3.5 3.5 9 9M12.5 3.5l-9 9" strokeLinecap="round" strokeLinejoin="round" />,
  },
  more: {
    box: 24,
    weight: 0,
    shape: (
      <>
        <circle cx="5" cy="12" r="1.8" fill="currentColor" />
        <circle cx="12" cy="12" r="1.8" fill="currentColor" />
        <circle cx="19" cy="12" r="1.8" fill="currentColor" />
      </>
    ),
  },
  dots: {
    box: 24,
    weight: 3,
    shape: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeLinecap="round" strokeLinejoin="round" />,
  },
  back: {
    box: 24,
    weight: 1.8,
    shape: <path d="m15 5-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />,
  },
  comment: {
    box: 24,
    weight: 1.8,
    shape: (
      <path
        d="M20 11.5a7.5 7.5 0 0 1-11 6.6L4 19.5l1.4-4.6A7.5 7.5 0 1 1 20 11.5z"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  save: {
    box: 24,
    weight: 1.8,
    shape: (
      <path
        d="M12 4v11M7.500 11l4.500 4.500L16.500 11M5 20h14"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  cross: {
    box: 24,
    weight: 2,
    shape: <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />,
  },
  chevron: {
    box: 16,
    weight: 1.8,
    shape: <path d="M4 6.5 8 10.5l4-4" strokeLinecap="round" strokeLinejoin="round" />,
  },
  letter: {
    box: 24,
    weight: 1.8,
    shape: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="m3.5 7 8.5 6 8.5-6" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  openLetter: {
    box: 24,
    weight: 1.8,
    shape: (
      <>
        <path
          d="M3 10 12 4l9 6v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d="m3.5 10.5 8.5 6 8.5-6" strokeLinecap="round" strokeLinejoin="round" />
      </>
    ),
  },
  bin: {
    box: 24,
    weight: 1.8,
    shape: (
      <path
        d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10.300 11v5M13.700 11v5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ),
  },
  send: {
    box: 24,
    weight: 2.2,
    shape: <path d="M12 19V5M5 12l7-7 7 7" strokeLinecap="round" strokeLinejoin="round" />,
  },
};

interface IconProps {
  name: IconName;
  weight?: number;
  className?: string;
}

export function Icon({ name, weight, className }: IconProps) {
  const { box, shape, weight: usual } = DRAWINGS[name];
  return (
    <svg
      viewBox={`0 0 ${box} ${box}`}
      fill="none"
      stroke="currentColor"
      strokeWidth={weight ?? usual}
      aria-hidden="true"
      className={className}
    >
      {shape}
    </svg>
  );
}
