import { profileSchema } from '@shared/profile.ts';
import { TextField } from '@/components/TextField.tsx';
import { callBrok } from '@/lib/api.ts';
import { savedOrTyped } from '@/lib/saving.ts';
import { SettingRow } from './SettingRow.tsx';

const LONGEST = 40;

interface NameRowProps {
  name: string;
  onSaved: () => Promise<void>;
  onProblem: (message: string) => void;
}

export function NameRow({ name, onSaved, onProblem }: NameRowProps) {
  async function save(typed: string) {
    const saved = await callBrok('profile', { firstName: typed.trim() }, profileSchema);
    await onSaved();
    return saved.name;
  }
  return (
    <SettingRow title="Your name" note="What your Bots call you">
      <TextField
        label="Your name"
        value={name}
        placeholder="Your first name"
        maxLength={LONGEST}
        onSave={typed => savedOrTyped(typed, () => save(typed), onProblem)}
        className="w-220"
      />
    </SettingRow>
  );
}
