import type { ReactNode } from 'react';

type Drawing = 'read' | 'sort' | 'write' | 'think';

const DRAWING_FOR: Record<string, Drawing> = {
  files: 'read',
  web: 'read',
  mail: 'read',
  test: 'read',
  plan: 'sort',
  talk: 'think',
  think: 'think',
  other: 'think',
  run: 'think',
  down: 'think',
};

const DRAWINGS: Record<Drawing, ReactNode> = {
  read: (
    <>
      <path d="M6 8h30M6 16h24M6 24h28" />
      <g className="animate-step-look text-pink-soft">
        <circle cx="12" cy="10" r="6" className="fill-page" />
        <path d="m16.5 14.5 4 4" />
      </g>
    </>
  ),
  sort: (
    <g stroke="none">
      <circle cx="10" cy="16" r="5" className="animate-step-swap-right fill-pink-soft" />
      <circle cx="22" cy="16" r="5" className="fill-ball-dim" />
      <circle cx="34" cy="16" r="5" className="animate-step-swap-left fill-muted" />
    </g>
  ),
  write: (
    <>
      <path pathLength="1" d="M7 12h26" strokeDasharray="1" className="animate-step-ink" />
      <path pathLength="1" d="M7 21h18" strokeDasharray="1" className="animate-step-ink-second" />
      <path d="m7 11 6-8 3 2-6 8-4 1z" className="animate-step-pen fill-page text-pink-soft" />
    </>
  ),
  think: (
    <g stroke="none" className="fill-pink-soft">
      <circle cx="12" cy="18" r="3.5" className="animate-step-dot" />
      <circle cx="22" cy="18" r="3.5" className="animate-step-dot-second" />
      <circle cx="32" cy="18" r="3.5" className="animate-step-dot-third" />
    </g>
  ),
};

export function StepDrawing({ kind }: { kind: string }) {
  const drawing = DRAWING_FOR[kind] ?? 'write';
  return (
    <svg
      key={drawing}
      viewBox="0 0 44 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      aria-hidden="true"
      className="relative h-32 w-44 flex-none overflow-visible text-disabled"
    >
      {DRAWINGS[drawing]}
    </svg>
  );
}
