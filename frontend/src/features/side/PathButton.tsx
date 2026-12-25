import type { ComponentProps } from 'react';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

export const OPEN_HINT = 'Click to open, Command click to show in Finder';

interface PathButtonProps extends Omit<ComponentProps<'button'>, 'onClick' | 'type'> {
  path: string;
  agentId: string;
  onProblem: (problem: string) => void;
}

export function PathButton({ path, agentId, onProblem, ...rest }: PathButtonProps) {
  const reveal = (open: boolean) =>
    callBrok('reveal', { path, agentId, open }, doneSchema).catch((problem: unknown) =>
      onProblem(wordsOf(problem)),
    );
  return (
    <button
      type="button"
      data-path={path}
      onClick={event => void reveal(!(event.metaKey || event.ctrlKey))}
      {...rest}
    />
  );
}
