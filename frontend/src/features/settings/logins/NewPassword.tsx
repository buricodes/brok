import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/Button.tsx';
import { Input } from '@/components/Input.tsx';
import { RowForm } from '../access/RowActions.tsx';

interface NewPasswordProps {
  name: string;
  onSave: (pass: string) => Promise<boolean>;
  onClose: () => void;
}

export function NewPassword({ name, onSave, onClose }: NewPasswordProps) {
  const [pass, setPass] = useState('');
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => field.current?.focus(), []);

  async function save() {
    if (await onSave(pass)) onClose();
  }

  return (
    <RowForm onSubmit={() => void save()}>
      <Input
        ref={field}
        type="password"
        aria-label={`New password for ${name}`}
        placeholder="New password"
        autoComplete="new-password"
        value={pass}
        onChange={event => setPass(event.target.value)}
        className="w-190"
      />
      <Button look="primary" onClick={save}>
        Save
      </Button>
      <Button onClick={onClose}>Cancel</Button>
    </RowForm>
  );
}
