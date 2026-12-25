import type { ReactNode } from 'react';
import type { Task } from '@shared/tasks.ts';
import { cn } from '@/lib/cn.ts';
import { useTasks } from '../TasksContext.ts';

export const ROW = cn(
  'group/task relative flex gap-14 border-b border-rule last:border-b-0',
  'before:pointer-events-none before:absolute before:-inset-x-12 before:inset-y-2 before:rounded-row',
  'before:transition-colors before:duration-120',
);
export const ROW_HOVER = 'hover:before:bg-chip-hover';
export const ROW_MIDDLE = 'min-h-64 items-center py-11';
export const ROW_SLIM = 'min-h-48 items-center py-6';
const ROW_TOP = 'min-h-64 items-start py-16';

export const TILTS = 'relative group-hover/task:scale-110 group-hover/task:-rotate-8';

interface TaskRowProps {
  task: Task;
  isAsking?: boolean;
  children: ReactNode;
}

export function TaskRow({ task, isAsking = false, children }: TaskRowProps) {
  const isOpen = useTasks().openTaskId === task.id;
  return (
    <div
      data-rises
      data-glide={task.id}
      data-task={task.id}
      data-asking={isAsking || undefined}
      className={cn(ROW, ROW_HOVER, isAsking ? ROW_TOP : ROW_MIDDLE, isOpen && 'before:bg-chip')}
    >
      {children}
    </div>
  );
}

export function RowTitle({ onPress, isLarge, children }: RowTitleProps) {
  return (
    <button
      type="button"
      data-task-name
      onClick={onPress}
      className={cn(
        'block w-fit max-w-full cross-out text-start font-strong wrap-anywhere after:absolute after:inset-0',
        isLarge && 'text-found',
      )}
    >
      {children}
    </button>
  );
}
interface RowTitleProps {
  onPress: () => void;
  isLarge?: boolean;
  children: string;
}

export function TaskTitle({ task, isLarge }: { task: Task; isLarge?: boolean }) {
  const { toggleTask } = useTasks().actions;
  return (
    <RowTitle onPress={() => toggleTask(task.id)} isLarge={isLarge}>
      {task.name}
    </RowTitle>
  );
}

export const RowNote = ({ children }: { children: ReactNode }) => (
  <p className="m-0 text-detail text-pretty wrap-anywhere text-dim">{children}</p>
);

export const RowSide = ({ children }: { children: ReactNode }) => (
  <span className="relative text-note leading-20 whitespace-nowrap text-dim tabular-nums">{children}</span>
);
