import { useEffect, useEffectEvent, useRef, type ComponentProps } from 'react';
import { cn } from '@/lib/cn.ts';

const TONES = {
  plain: { '--filled': 'var(--color-text)', '--unfilled': 'var(--color-track-strong)' },
  pink: { '--filled': 'var(--color-pink-mid)', '--unfilled': 'var(--color-connector)' },
  amber: { '--filled': 'var(--color-amber)', '--unfilled': 'var(--color-connector)' },
};

interface SliderProps extends Pick<
  ComponentProps<'input'>,
  'step' | 'disabled' | 'className' | 'aria-valuetext'
> {
  label: string;
  value: number;
  min: number;
  max: number;
  tone?: keyof typeof TONES;
  onSlide: (value: number) => void;
  onChange: (value: number) => void;
}

export function Slider(props: SliderProps) {
  const { label, value, min, max, tone = 'plain', onSlide, onChange, className, ...rest } = props;
  const input = useRef<HTMLInputElement>(null);
  const letGo = useEffectEvent(() => onChange(Number(input.current?.value)));

  useEffect(() => {
    const element = input.current;
    const listen = () => letGo();
    element?.addEventListener('change', listen);
    return () => element?.removeEventListener('change', listen);
  }, []);

  const filled = `${(((value - min) / (max - min)) * 100).toFixed(1)}%`;
  return (
    <input
      ref={input}
      type="range"
      aria-label={label}
      min={min}
      max={max}
      value={value}
      onChange={event => onSlide(Number(event.target.value))}
      className={cn('slider', className)}
      style={{ ...TONES[tone], '--fill': filled }}
      {...rest}
    />
  );
}
