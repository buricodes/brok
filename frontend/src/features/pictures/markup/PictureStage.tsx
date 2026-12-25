import { useState, type CSSProperties, type PointerEvent } from 'react';
import { cn } from '@/lib/cn.ts';
import { pictureAddress } from '@/lib/safeAddress.ts';
import type { MarkUp, MarkUpState } from './MarkUp.ts';
import type { Point } from './sheet.ts';
import { Ink } from './Ink.tsx';
import { Tools } from './Tools.tsx';

const SMALLEST_STEP = 1 / 400;
const PICTURE = 'absolute inset-0 block size-full max-h-none max-w-none rounded-none object-fill';

function spotOf(event: PointerEvent<HTMLElement>): Point {
  const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
  const within = (share: number) => Math.max(0, Math.min(1, share));
  return [within((event.clientX - left) / width), within((event.clientY - top) / height)];
}

function useDrawing(work: MarkUp, { stage, tool, picture }: MarkUpState) {
  const [line, setLine] = useState<Point[] | null>(null);
  const { width, height } = picture;
  return {
    line,
    handlers: {
      onPointerDown(event: PointerEvent<HTMLElement>) {
        if (stage !== 'mark' || event.button || line) return;
        event.preventDefault();
        const spot = spotOf(event);
        if (tool === 'pin') return work.add([spot], true);
        setLine([spot]);
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove(event: PointerEvent<HTMLElement>) {
        const last = line?.at(-1);
        if (!line || !last) return;
        const spot = spotOf(event);
        const step = Math.hypot((spot[0] - last[0]) * width, (spot[1] - last[1]) * height);
        if (step >= Math.max(width, height) * SMALLEST_STEP) setLine([...line, spot]);
      },
      onPointerUp() {
        if (line) work.add(line, false);
        setLine(null);
      },
      onPointerCancel: () => setLine(null),
    },
  };
}

export function PictureStage({ work, state }: { work: MarkUp; state: MarkUpState }) {
  const { stage, view, picture, oldAddress, sheet, turn, isFresh } = state;
  const { line, handlers } = useDrawing(work, state);
  const canDraw = stage === 'mark' && view === 'now';
  const isNew = stage === 'done' && view === 'now';
  return (
    <section
      aria-label="Picture"
      className="@container-size relative grid min-h-0 min-w-0 place-items-center px-14 pt-56 pb-84 roomy:px-32 roomy:pt-64 roomy:pb-92"
    >
      <div
        {...handlers}
        data-picture=""
        style={{ '--shape': (picture.width / picture.height).toFixed(5) } as CSSProperties}
        className={cn(
          'relative aspect-(--shape) w-[min(100cqw,100cqh*var(--shape))] touch-none overflow-clip rounded-row shadow-marked select-none',
          stage === 'mark' ? 'cursor-crosshair' : 'cursor-default',
        )}
      >
        {isNew && <img src={pictureAddress(oldAddress)} alt="" className={PICTURE} />}
        <img
          key={`${view} ${turn}`}
          src={pictureAddress(view === 'old' ? oldAddress : picture.address)}
          alt={picture.name}
          draggable={false}
          className={cn(
            PICTURE,
            stage === 'busy' && 'animate-thinking-picture',
            isNew && isFresh && 'animate-wipe-in [clip-path:inset(0)]',
          )}
        />
        {isNew && isFresh && (
          <span className="absolute inset-y-0 -ms-2 w-3 animate-wipe-edge bg-white shadow-wipe-edge motion-reduce:hidden!" />
        )}
        {(canDraw || stage === 'busy') && <Ink marks={sheet.marks} line={line} picture={picture} />}
      </div>
      {canDraw && <Tools work={work} state={state} />}
    </section>
  );
}
