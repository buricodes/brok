import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';

interface SegmentedControlProps<Value> {
  label: string;
  options: { value: Value; label: ReactNode }[];
  value: Value;
  onChange: (value: Value) => void;
}

export function SegmentedControl<Value extends string | number>(props: SegmentedControlProps<Value>) {
  const { label, options, value, onChange } = props;
  const chosen = Math.max(
    0,
    options.findIndex(option => option.value === value),
  );
  return (
    <div
      role="group"
      aria-label={label}
      className="relative inline-grid flex-none auto-cols-fr grid-flow-col rounded-field bg-field p-3"
    >
      <i
        className="absolute inset-y-3 start-3 rounded-segment bg-segment transition-transform duration-250 ease-glide"
        style={{
          width: `calc((100% - 6px) / ${options.length})`,
          transform: `translateX(${chosen * 100}%)`,
        }}
      />
      {options.map((option, index) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={index === chosen}
          onClick={() => onChange(option.value)}
          className={cn(
            'relative h-28 px-14 text-center text-action leading-20 whitespace-nowrap transition-colors duration-120',
            index === chosen ? 'text-brightest' : 'text-muted',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
