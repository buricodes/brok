import { useState, type KeyboardEvent } from 'react';

type Save = (name: string) => Promise<unknown>;

export function useEditedName(value: string, onSave: Save, showsSavedAtOnce = false) {
  const [typed, setTyped] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [known, setKnown] = useState(value);
  if (known !== value) {
    setKnown(value);
    if (!isEditing) setTyped(null);
  }

  async function leave() {
    setIsEditing(false);
    if (typed === null || typed === value) return;
    await onSave(typed);
    if (showsSavedAtOnce) setTyped(null);
  }
  return {
    field: {
      value: typed ?? value,
      autoComplete: 'off',
      onFocus: () => setIsEditing(true),
      onBlur: leave,
      onChange: (event: { target: { value: string } }) => setTyped(event.target.value),
      onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') event.currentTarget.blur();
      },
    },
  };
}
