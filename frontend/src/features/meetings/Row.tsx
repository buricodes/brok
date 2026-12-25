import type { PropsWithChildren, ReactNode } from 'react';
import { Switch } from '@/components/Switch.tsx';
import { cn } from '@/lib/cn.ts';

export const ROW = 'flex min-h-56 items-center gap-14 border-b border-rule py-9 last:border-b-0';
export const ROW_NOTE = 'block text-note text-dim';

interface RowWordsProps extends PropsWithChildren {
  title: string;
  isDone?: boolean;
  note: ReactNode;
}

export function RowWords({ title, isDone, note }: RowWordsProps) {
  return (
    <div className="min-w-0 flex-1">
      <b className={cn('font-strong wrap-anywhere', isDone && 'text-dim')}>{title}</b>
      <small className={cn(ROW_NOTE, 'wrap-anywhere')}>{note}</small>
    </div>
  );
}

interface SwitchRowProps {
  title: string;
  note: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}

export function SwitchRow({ title, note, isOn, onChange }: SwitchRowProps) {
  return (
    <div className={ROW}>
      <RowWords title={title} note={note} />
      <Switch label={title} isOn={isOn} onChange={onChange} />
    </div>
  );
}
