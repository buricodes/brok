import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { App } from '@shared/apps.ts';
import { Button } from '@/components/Button.tsx';
import { Input } from '@/components/Input.tsx';

const LONGEST_NAME = 40;

interface RenameFormProps {
  app: App;
  startsSelected: boolean;
  onSave: (name: string) => void;
}

export function RenameForm({ app, startsSelected, onSave }: RenameFormProps) {
  const [name, setName] = useState(app.label);
  const input = useRef<HTMLInputElement>(null);
  const start = useEffectEvent(() => {
    if (startsSelected) input.current?.select();
  });
  useEffect(() => start(), []);

  return (
    <form
      onSubmit={event => {
        event.preventDefault();
        onSave(name);
      }}
      className="flex flex-1 gap-8"
    >
      <Input
        ref={input}
        aria-label={`Name for this ${app.name} account`}
        maxLength={LONGEST_NAME}
        value={name}
        onChange={event => setName(event.target.value)}
        className="max-w-240 flex-1"
      />
      <Button look="primary" onClick={() => onSave(name)}>
        Save
      </Button>
    </form>
  );
}
