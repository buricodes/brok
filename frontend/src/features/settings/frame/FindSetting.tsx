import type { KeyboardEvent } from 'react';
import { Icon } from '@/components/Icon.tsx';

interface FindSettingProps {
  text: string;
  onType: (text: string) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

export function FindSetting({ text, onType, onKeyDown }: FindSettingProps) {
  return (
    <label
      data-find-setting
      className="mb-12 flex h-34 items-center gap-8 rounded-field bg-find px-10 text-dim focus-within:shadow-find-focus max-roomy:me-40"
    >
      <Icon name="find" className="size-14" />
      <input
        placeholder="Find a setting"
        aria-label="Find a setting"
        autoComplete="off"
        spellCheck={false}
        value={text}
        onChange={event => onType(event.target.value)}
        onKeyDown={onKeyDown}
        className="min-w-0 flex-1 border-0 bg-transparent text-detail text-text outline-none placeholder:text-dim"
      />
    </label>
  );
}
