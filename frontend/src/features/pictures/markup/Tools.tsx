import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import type { MarkUp, MarkUpState } from './MarkUp.ts';

const TOOL =
  'tool-motion flex min-h-40 items-center gap-7 rounded-tool px-14 text-small leading-[inherit] font-medium whitespace-nowrap enabled:active:scale-96 disabled:opacity-45';
const IDLE = 'text-tool-words enabled:hover:bg-chip enabled:hover:text-brightest';
const CHOICES = [
  { tool: 'draw', words: 'Draw', shape: <path d="m4 20 1-4L16 5l3 3L8 19z" /> },
  {
    tool: 'pin',
    words: 'Comment',
    shape: <path d="M12 21s-6-5.500-6-10.500a6 6 0 0 1 12 0C18 15.500 12 21 12 21z" />,
  },
] as const;

export const Tools = ({ work, state }: { work: MarkUp; state: MarkUpState }) => (
  <div
    role="toolbar"
    aria-label="Tools"
    className="absolute bottom-24 left-1/2 flex -translate-x-1/2 gap-2 rounded-bubble bg-logo p-5 shadow-tools"
  >
    {CHOICES.map(({ tool, words, shape }) => (
      <button
        key={tool}
        type="button"
        aria-pressed={state.tool === tool}
        onClick={() => work.choose(tool)}
        className={cn(TOOL, state.tool === tool ? 'bg-marker text-white' : IDLE)}
      >
        <ToolIcon>{shape}</ToolIcon>
        {words}
      </button>
    ))}
    <button type="button" disabled={!state.sheet.marks.length} onClick={work.undo} className={cn(TOOL, IDLE)}>
      <ToolIcon>
        <path d="M8 6 4 10l4 4M4 10h10a5 5 0 0 1 0 10h-3" />
      </ToolIcon>
      Undo
    </button>
  </div>
);

const ToolIcon = ({ children }: { children: ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    className="size-16"
  >
    {children}
  </svg>
);
