import type { ComponentProps } from 'react';
import { useSavedText } from '@/lib/useSavedText.ts';
import { Input } from './Input.tsx';

interface TextFieldProps extends Pick<
  ComponentProps<'input'>,
  'placeholder' | 'maxLength' | 'inputMode' | 'className'
> {
  label?: string;
  value: string;
  onSave: (text: string) => Promise<string>;
}

export function TextField({ label, value, onSave, ...rest }: TextFieldProps) {
  const { text, setText, save } = useSavedText(value, onSave);
  return (
    <Input
      aria-label={label}
      value={text}
      onChange={event => setText(event.target.value)}
      onBlur={save}
      onKeyDown={event => event.key === 'Enter' && save()}
      {...rest}
    />
  );
}
