import type { ComponentProps } from 'react';

export function TextBox(props: Omit<ComponentProps<'textarea'>, 'className'>) {
  return (
    <textarea
      className="min-h-76 w-full min-w-0 resize-y rounded-field border-0 bg-field px-11 py-9 text-option text-text shadow-field outline-none placeholder:text-dim focus:shadow-field-focus"
      {...props}
    />
  );
}
