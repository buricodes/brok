import { cn } from '@/lib/cn.ts';
import { DeviceButton } from './DeviceButton.tsx';
import { nearerSpeaker, type Result } from './results.ts';
import type { Side, Sound } from './sound.ts';
import { heightOf, topOf } from './stageLayout.ts';
import type { DeviceDrag } from './useDeviceDrag.ts';

const SIDES = {
  mic: { title: 'You speak into', empty: 'No microphone connected', place: 'left-0 pe-4 text-end' },
  speaker: { title: 'Brok speaks from', empty: 'No speaker connected', place: 'right-0 ps-4' },
};

interface DeviceListProps {
  side: Side;
  sound: Sound | null;
  result: Result | null;
  drag: DeviceDrag;
  onChoose: (side: Side, name: string) => void;
}

function suggestionOf(side: Side, sound: Sound, result: Result | null) {
  if (side === 'mic') return result?.bestMic;
  return result?.code === 'unheard' ? nearerSpeaker(sound)?.name : undefined;
}

export function DeviceList({ side, sound, result, drag, onChoose }: DeviceListProps) {
  const { title, empty, place } = SIDES[side];
  const suggestion = sound && suggestionOf(side, sound, result);
  return (
    <>
      <div className={cn('absolute top-0 w-device text-action leading-20 text-dim', place)}>{title}</div>
      {sound?.[side].length === 0 && (
        <p
          className={cn('absolute w-device text-detail text-pretty text-dim', place)}
          style={{ top: heightOf(sound) / 2 }}
        >
          {empty}
        </p>
      )}
      {sound?.[side].map((device, row) => (
        <DeviceButton
          key={device.name}
          device={device}
          side={side}
          row={row}
          top={topOf(sound, side, row)}
          isSuggested={!device.isInUse && suggestion === device.name}
          isOver={drag.over?.side === side && drag.over.row === row}
          onChoose={() => !drag.wasJustDropped() && onChoose(side, device.name)}
          onGrab={event => drag.grab(side, event)}
        />
      ))}
    </>
  );
}
