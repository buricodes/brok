import type { ComponentProps } from 'react';
import { useSavedText } from '@/lib/useSavedText.ts';
import { TextBox } from './TextBox.tsx';

interface TextAreaProps extends Pick<ComponentProps<'textarea'>, 'placeholder' | 'maxLength' | 'rows'> {
  label: string;
  value: string;
  onSave: (text: string) => Promise<string>;
}

export function TextArea({ label, value, onSave, ...rest }: TextAreaProps) {
  const { text, setText, save } = useSavedText(value, onSave);
  return (
    <TextBox
      aria-label={label}
      value={text}
      onChange={event => setText(event.target.value)}
      onBlur={save}
      {...rest}
    />
  );
}
