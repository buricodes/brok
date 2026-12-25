import { useRef, useState } from 'react';

const BELOW_ROW = 52;

export function usePicker() {
  const opener = useRef<HTMLElement>(null);
  const [target, setTarget] = useState('');
  const [top, setTop] = useState(0);

  function close() {
    setTarget('');
    opener.current?.focus({ preventScroll: true });
  }

  return {
    target,
    top,
    close,
    toggle(next: string, button: HTMLElement) {
      if (next === target) return close();
      opener.current = button;
      setTop((button.parentElement?.offsetTop ?? 0) + BELOW_ROW);
      setTarget(next);
    },
  };
}
export type Picker = ReturnType<typeof usePicker>;
