import { cn } from '@/lib/cn.ts';

const LOOKS = {
  green: { on: 'bg-switch-on', off: 'bg-switch-off', motion: 'after:duration-250 after:ease-glide' },
  pink: { on: 'bg-pinned', off: 'bg-switch-idle', motion: 'after:duration-220 after:ease-out' },
};

interface SwitchProps {
  look?: keyof typeof LOOKS;
  label: string;
  isOn: boolean;
  onChange: (isOn: boolean) => void;
}

export function Switch({ look = 'green', label, isOn, onChange }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      aria-label={label}
      onClick={() => onChange(!isOn)}
      className={cn(
        'relative h-24 w-40 flex-none rounded-pill transition-colors duration-180',
        'after:absolute after:start-3 after:top-3 after:size-18 after:rounded-half after:bg-white',
        'after:transition-transform',
        LOOKS[look].motion,
        isOn ? cn(LOOKS[look].on, 'after:translate-x-16') : LOOKS[look].off,
      )}
    />
  );
}
