import { useRef, useState, type ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

interface ChoiceFieldProps extends Pick<
  ComponentProps<'input'>,
  'id' | 'placeholder' | 'maxLength' | 'inputMode'
> {
  value: string;
  isNarrow?: boolean;
  onSave: (text: string) => Promise<boolean>;
}

export function ChoiceField({ value, isNarrow, onSave, ...rest }: ChoiceFieldProps) {
  const [typed, setTyped] = useState<string | null>(null);
  const field = useRef<HTMLInputElement>(null);
  const sent = useRef(value);
  const text = typed ?? value;

  async function save() {
    if (text !== sent.current) {
      sent.current = text;
      if (!(await onSave(text))) return;
    }
    if (document.activeElement !== field.current) setTyped(null);
  }

  return (
    <input
      ref={field}
      type="text"
      data-choice-field
      autoComplete="off"
      value={text}
      onChange={event => setTyped(event.target.value)}
      onFocus={() => (sent.current = text)}
      onBlur={() => void save()}
      onKeyDown={event => event.key === 'Enter' && void save()}
      className={cn(
        'min-h-34 rounded-field border-0 bg-fill px-11 py-6 text-text placeholder:text-axis',
        'outline-offset-2',
        isNarrow ? 'w-110' : 'w-full',
      )}
      {...rest}
    />
  );
}
