import { useRef, useState } from 'react';

export function useSavedText(value: string, onSave: (text: string) => Promise<string>) {
  const [text, setText] = useState(value);
  const lastSent = useRef(value);

  async function save() {
    if (text === lastSent.current) return;
    lastSent.current = text;
    const saved = await onSave(text);
    setText(current => {
      if (current !== text) return current;
      lastSent.current = saved;
      return saved;
    });
  }

  return { text, setText, save };
}
