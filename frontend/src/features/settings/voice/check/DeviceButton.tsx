import type { PointerEvent } from 'react';
import { cn } from '@/lib/cn.ts';
import { DeviceIcon, labelOf } from './deviceLooks.tsx';
import type { Device, Side } from './sound.ts';

const ARRIVES_AFTER_MS = 60;
const SIDES = {
  mic: 'left-0 flex-row-reverse text-end [--from:-14px]',
  speaker: 'right-0 [--from:14px]',
};

interface DeviceButtonProps {
  device: Device;
  side: Side;
  row: number;
  top: number;
  isSuggested: boolean;
  isOver: boolean;
  onChoose: () => void;
  onGrab: (event: PointerEvent) => void;
}

export function DeviceButton(props: DeviceButtonProps) {
  const { device, side, row, top, isSuggested, isOver, onChoose, onGrab } = props;
  const { name, isInUse } = device;
  const suggestion = side === 'mic' ? 'Hears you best' : 'Try this one';
  return (
    <button
      type="button"
      aria-pressed={isInUse}
      title={name}
      onClick={onChoose}
      onPointerDown={onGrab}
      className={cn(
        'group/device absolute flex h-54 w-device animate-arrive touch-none items-center gap-12 rounded-device',
        'device-motion leading-18 select-none [-webkit-tap-highlight-color:transparent] active:scale-98',
        SIDES[side],
        isInUse ? 'cursor-grab text-brightest' : 'hover:text-device-hover',
        !isInUse && (isOver ? 'text-brightest' : 'text-device'),
      )}
      style={{ top, animationDelay: `${row * ARRIVES_AFTER_MS}ms` }}
    >
      <i
        data-mic={side === 'mic' ? name : undefined}
        className={cn(
          'device-dot-motion grid size-42 flex-none place-items-center rounded-half group-hover/device:scale-108',
          isOver && 'scale-120 bg-brightest text-page',
          !isOver && isInUse && 'scale-106 bg-pink-mid text-page',
          !isOver && isSuggested && 'animate-beckon bg-pink-faint text-pink-soft',
          !isOver && !isInUse && !isSuggested && 'bg-device-dot',
        )}
      >
        <DeviceIcon device={device} side={side} />
      </i>
      <span className="min-w-0 flex-1">
        <b className="block truncate font-strong">{name}</b>
        <small className={cn('block text-label', isSuggested ? 'text-pink-soft' : 'text-device-note')}>
          {isSuggested ? suggestion : labelOf(device, side)}
        </small>
      </span>
    </button>
  );
}
