import type { ComponentProps } from 'react';
import { Input } from '@/components/Input.tsx';

interface LabelledInputProps extends ComponentProps<typeof Input> {
  label: string;
}

export function LabelledInput({ label, ...rest }: LabelledInputProps) {
  return (
    <label className="text-action leading-20 text-dim">
      {label}
      <Input spellCheck={false} className="mt-5 block w-full" {...rest} />
    </label>
  );
}
