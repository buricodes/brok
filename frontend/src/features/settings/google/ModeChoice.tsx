import type { FileMode } from '@shared/googleFiles.ts';
import { MODES } from './fileWords.ts';

interface ModeChoiceProps {
  fileName: string;
  value: FileMode;
  onChange: (mode: FileMode) => void;
}

export function ModeChoice({ fileName, value, onChange }: ModeChoiceProps) {
  function choose(chosen: string) {
    const mode = MODES.find(option => option.value === chosen);
    if (mode) onChange(mode.value);
  }
  return (
    <select
      aria-label={`What Bots may do with ${fileName}`}
      value={value}
      onChange={event => choose(event.target.value)}
      className="select-arrow col-[2/-1] h-34 min-w-0 justify-self-start rounded-field border-0 bg-transparent py-0 ps-11 pe-30 text-action leading-20 text-muted outline-none focus:shadow-field-focus broad:col-auto broad:justify-self-auto"
    >
      {MODES.map(mode => (
        <option key={mode.value} value={mode.value}>
          {mode.label}
        </option>
      ))}
    </select>
  );
}
