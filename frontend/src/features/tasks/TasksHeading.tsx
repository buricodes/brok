import type { Board } from '@shared/tasks.ts';
import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { Rolling } from './rows/Rolling.tsx';
import { countFinished, groupsOf, summaryOf } from './sorting.ts';
import type { Tab } from './view.ts';

interface TasksHeadingProps {
  board?: Board;
  tab: Tab;
  onShowTab: (tab: Tab) => void;
}

export function TasksHeading({ board, tab, onShowTab }: TasksHeadingProps) {
  const summary = board ? summaryOf(groupsOf(board)) : 'Looking at what is going on.';
  return (
    <header className="mb-22 flex flex-wrap items-start gap-20">
      <div className="shrink grow-1 basis-240">
        <h1 className="m-0 text-tasks-title font-semibold tracking-tasks-title">Tasks</h1>
        <p aria-live="polite" className="m-0 mt-4 text-control text-pretty text-dim">
          <Rolling>{summary}</Rolling>
        </p>
      </div>
      <SegmentedControl
        label="Show"
        value={tab}
        onChange={onShowTab}
        options={[
          { value: 'open', label: 'Open' },
          { value: 'done', label: <DoneLabel count={board ? countFinished(board) : 0} /> },
        ]}
      />
    </header>
  );
}

function DoneLabel({ count }: { count: number }) {
  return (
    <span data-done-tab>
      Done
      {count > 0 && (
        <>
          {' '}
          <span className="text-dim tabular-nums">
            <Rolling>{count}</Rolling>
          </span>
        </>
      )}
    </span>
  );
}
