import { useRef, type MouseEvent } from 'react';
import { Answer } from './Answer.tsx';
import { answerPlace, spotPlace } from './answerPlace.ts';
import type { PhotoTalk } from './usePhotoTalk.ts';
import { useWidth } from './useWidth.ts';

interface PhotoProps {
  address: string;
  name: string;
  talk: PhotoTalk;
}

function pressedPlace({ clientX, clientY, detail, currentTarget }: MouseEvent) {
  const { left, top, width, height } = currentTarget.getBoundingClientRect();
  if (!detail || !width || !height) return undefined;
  const share = (length: number, whole: number) => Math.min(1, Math.max(0, length / whole));
  return { x: share(clientX - left, width), y: share(clientY - top, height) };
}

export function Photo({ address, name, talk }: PhotoProps) {
  const { spot, answer, isAsking, askAt } = talk;
  const frame = useRef<HTMLButtonElement>(null);
  const width = useWidth(frame);
  const place = spot && answerPlace(spot, width);
  return (
    <div className="flex min-h-0 w-full flex-col items-center justify-center gap-14">
      <button
        ref={frame}
        type="button"
        aria-label="Ask about a spot in the photo"
        onClick={event => askAt(pressedPlace(event))}
        className="photo-in relative block max-h-full min-h-0 cursor-crosshair overflow-hidden rounded-row p-0 text-start text-white"
      >
        <img src={address} alt={name} className="block photo-size object-contain" />
        {spot && (
          <span
            aria-hidden="true"
            data-waiting={isAsking || undefined}
            className="photo-lens"
            style={spotPlace(spot)}
          />
        )}
        {answer && place && <Answer key={answer} words={answer} isOnPhoto style={place} />}
      </button>
      {answer && !place && <Answer key={answer} words={answer} isOnPhoto={false} />}
    </div>
  );
}
