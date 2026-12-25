import { useEffect, useState } from 'react';

const REMEMBERED_MS = 5000;

export function useSecondPress(rememberedMs = REMEMBERED_MS) {
  const [pressed, setPressed] = useState('');
  useEffect(() => {
    if (!pressed) return;
    const timer = setTimeout(() => setPressed(''), rememberedMs);
    return () => clearTimeout(timer);
  }, [pressed, rememberedMs]);

  return {
    pressed,
    press(name: string, onSure: () => void) {
      setPressed(pressed === name ? '' : name);
      if (pressed === name) onSure();
    },
  };
}
