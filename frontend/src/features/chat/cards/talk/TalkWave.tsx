import { useMemo, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import type { TalkMoment, TalkNote } from '@shared/talks.ts';
import { cn } from '@/lib/cn.ts';
import { middleOf, nearestBar, WAVE, type Bar } from './talkBars.ts';
import { TalkPicture } from './TalkPicture.tsx';

const STEPS: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };

interface TalkWaveProps {
  talk: TalkNote;
  bars: Bar[];
  line: number;
  onPoint: (place: number) => void;
  onPlay: (line: number) => void;
}

const joined = (bars: Bar[]) => bars.map(({ path }) => path).join('');

function strokesOf({ lines, moments }: TalkNote, bars: Bar[]) {
  const kept = new Set(moments.map(({ line }) => line));
  const isYours = (bar: Bar) => lines[bar.line]?.who === 'you';
  return {
    yours: joined(bars.filter(bar => isYours(bar) && !kept.has(bar.line))),
    mine: joined(bars.filter(bar => !isYours(bar) && !kept.has(bar.line))),
    kept: joined(bars.filter(bar => kept.has(bar.line))),
  };
}

export function TalkWave({ talk, bars, line, onPoint, onPlay }: TalkWaveProps) {
  const strokes = useMemo(() => strokesOf(talk, bars), [talk, bars]);
  const now = useMemo(() => joined(bars.filter(bar => bar.line === line)), [bars, line]);
  const { lines, moments } = talk;
  const said = lines[line];
  function follow({ clientX, currentTarget }: PointerEvent) {
    const { left, width } = currentTarget.getBoundingClientRect();
    onPoint(nearestBar(bars, (clientX - left) / width));
  }
  function step(event: KeyboardEvent) {
    const ends: Record<string, number> = { Home: 0, End: lines.length - 1 };
    const next = ends[event.key] ?? line + (STEPS[event.key] ?? 0);
    if (next === line || !lines[next]) return;
    event.preventDefault();
    onPlay(next);
  }
  return (
    <div className={cn('relative mb-6', moments.some(({ picture }) => picture) ? 'mt-32' : 'mt-10')}>
      <div
        role="slider"
        tabIndex={0}
        aria-label="What was said"
        aria-valuemin={1}
        aria-valuemax={lines.length}
        aria-valuenow={line + 1}
        aria-valuetext={said && `${said.who === 'you' ? 'You' : 'Brok'}: ${said.text}`}
        onPointerMove={follow}
        onPointerDown={follow}
        onKeyDown={step}
        className="h-talk-wave cursor-crosshair touch-pan-y rounded-small"
      >
        <svg
          viewBox={`0 ${WAVE.top} ${WAVE.width} ${WAVE.height}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          className="talk-lines block size-full overflow-visible"
        >
          <path d={strokes.yours} className="stroke-talk-you" />
          <path d={strokes.mine} className="stroke-talk-brok" />
          <path d={strokes.kept} className="stroke-pink-soft" />
          <path d={now} className="stroke-white" />
        </svg>
      </div>
      {moments.map((moment, place) => (
        <Pin
          key={place}
          {...{ moment, place }}
          isOn={moment.line === line}
          left={middleOf(bars, moment.line)}
          onPlay={onPlay}
        />
      ))}
    </div>
  );
}

interface PinProps {
  moment: TalkMoment;
  place: number;
  isOn: boolean;
  left: number;
  onPlay: (line: number) => void;
}

const Pin = ({ moment: { picture, text, line }, place, isOn, left, onPlay }: PinProps) =>
  picture && (
    <button
      type="button"
      tabIndex={-1}
      aria-label={`Play ${text}`}
      onClick={() => onPlay(line)}
      style={{ left: `${left * 100}%`, '--place': place } as CSSProperties}
      className={cn(
        'talk-pin-motion absolute -top-18 -ms-23 size-46 group-data-new/found:animate-talk-pin overflow-hidden rounded-card empty:hidden hover:-translate-y-4 hover:scale-110',
        isOn && '-translate-y-6 scale-116 shadow-talk-pin',
      )}
    >
      <TalkPicture name={picture} />
    </button>
  );
