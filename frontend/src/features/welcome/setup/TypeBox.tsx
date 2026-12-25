import type { ComponentProps, KeyboardEvent } from 'react';

interface TypeBoxProps extends Pick<ComponentProps<'input'>, 'ref' | 'type' | 'placeholder' | 'autoFocus'> {
  label: string;
  onEnter: () => void;
}

export function TypeBox({ label, placeholder = label, onEnter, ...rest }: TypeBoxProps) {
  function press(event: KeyboardEvent) {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    onEnter();
  }
  return (
    <input
      autoComplete="off"
      spellCheck={false}
      aria-label={label}
      placeholder={placeholder}
      onKeyDown={press}
      className="h-44 min-w-220 flex-1 rounded-row border border-typed-line bg-typed px-14 text-text"
      {...rest}
    />
  );
}
