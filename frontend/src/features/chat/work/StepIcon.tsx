import type { StepIconName } from './stepKinds.ts';

const LINES: Record<StepIconName, string> = {
  read: 'M4.5 2.5h4.5l3 3v8h-7.5z M9 2.5v3h3',
  run: 'M2.5 3.5h11v9h-11z M5 6.5l2 1.5-2 1.5 M8.5 10h2.5',
  edit: 'M10.5 2.8l2.7 2.7L6 12.7H3.3V10z',
  search: 'M7 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z M10 10l3.2 3.2',
  web: 'M8 2.2a5.8 5.8 0 1 1 0 11.6A5.8 5.8 0 0 1 8 2.2z M2.4 8h11.2 M8 2.2c1.9 2 1.9 9.6 0 11.6 M8 2.2c-1.9 2-1.9 9.6 0 11.6',
  down: 'M8 2.5v8 M4.8 7.6 8 10.8l3.2-3.2 M3 13.3h10',
  check: 'M3.6 8.4l2.8 2.8 6-6.4',
  cross: 'M4.5 4.5l7 7 M11.5 4.5l-7 7',
  test: 'M6 2.5h4 M7 2.5v4L3.6 12.3a1.1 1.1 0 0 0 1 1.7h6.8a1.1 1.1 0 0 0 1-1.7L9 6.5v-4',
  build: 'M2.5 5.5 8 2.5l5.5 3v5L8 13.5l-5.5-3z M2.5 5.5 8 8.5l5.5-3 M8 8.5v5',
  talk: 'M3 4.5A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5v5A1.5 1.5 0 0 1 11.5 11H7l-3 2.5V11h.5A1.5 1.5 0 0 1 3 9.5z',
  plan: 'M5.5 4h7 M5.5 8h7 M5.5 12h7 M3 4h.01 M3 8h.01 M3 12h.01',
  more: 'M4 8h.01 M8 8h.01 M12 8h.01',
  stop: 'M4.5 4.5h7v7h-7z',
  chevron: 'M4.5 6.5 8 10l3.5-3.5',
  spark:
    'M8 2.5v2.2 M8 11.3v2.2 M2.5 8h2.2 M11.3 8h2.2 M4.2 4.2l1.5 1.5 M10.3 10.3l1.5 1.5 M11.8 4.2l-1.5 1.5 M5.7 10.3l-1.5 1.5',
};

interface StepIconProps {
  name: StepIconName;
  size?: number;
  weight?: number;
  className?: string;
}

export function StepIcon({ name, size = 12, weight = 1.6, className }: StepIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" className={className}>
      <path
        d={LINES[name]}
        stroke="currentColor"
        strokeWidth={weight}
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
