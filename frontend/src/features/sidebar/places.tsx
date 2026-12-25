import type { ReactNode } from 'react';

const roundClock = (radius: number, hands: string) => (
  <>
    <circle cx="12" cy="12" r={radius} />
    <path d={hands} />
  </>
);

export const PLACES: { place: string; name: string; icon: ReactNode }[] = [
  { place: 'tasks', name: 'Tasks', icon: roundClock(9, 'm8.5 12 2.5 2.5 4.5-5') },
  { place: 'routines', name: 'Routines', icon: roundClock(9, 'M12 7v5l3 2') },
  {
    place: 'pages',
    name: 'Pages',
    icon: (
      <>
        <rect x="3.5" y="4" width="17" height="16" rx="3" />
        <path d="M3.5 9h17M9 9v11" />
      </>
    ),
  },
  {
    place: 'inbox',
    name: 'Inbox',
    icon: (
      <>
        <path d="M4 13h4l2 3h4l2-3h4" />
        <path d="M5 5h14l1 8v6H4v-6z" />
      </>
    ),
  },
  {
    place: 'meeting',
    name: 'Meeting notes',
    icon: (
      <>
        <rect x="9" y="3" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
      </>
    ),
  },
  { place: 'library', name: 'Library', icon: <path d="M5 4v16M9 4v16M13 5l5 15" /> },
  { place: 'day', name: 'Your day', icon: roundClock(8.5, 'M12 7.5V12l3 2') },
];
