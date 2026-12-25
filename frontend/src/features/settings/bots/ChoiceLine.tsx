import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { BotLine } from './BotLine.tsx';
import type { Choice } from './choices.ts';

interface ChoiceLineProps<Value> {
  title: string;
  note?: string;
  label: string;
  options: Choice<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}

export function ChoiceLine<Value extends string>({ title, note, ...control }: ChoiceLineProps<Value>) {
  return (
    <BotLine title={title} note={note}>
      <SegmentedControl {...control} />
    </BotLine>
  );
}
