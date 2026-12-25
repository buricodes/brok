import { useEffect, useRef, useState } from 'react';
import { Input } from '@/components/Input.tsx';

interface AccountNameProps {
  label: string;
  onRename: (label: string) => void;
}

export function AccountName({ label, onRename }: AccountNameProps) {
  const [text, setText] = useState(label);
  const lastSent = useRef(label);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    field.current?.focus();
    field.current?.setSelectionRange(0, 0);
  }, []);

  function save() {
    if (text === lastSent.current) return;
    lastSent.current = text;
    onRename(text);
  }

  return (
    <Input
      ref={field}
      aria-label="Name for this account"
      placeholder="Work account"
      value={text}
      onChange={event => setText(event.target.value)}
      onBlur={save}
      onKeyDown={event => event.key === 'Enter' && save()}
    />
  );
}
