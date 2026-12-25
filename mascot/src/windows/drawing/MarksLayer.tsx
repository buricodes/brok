import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useStore } from '@/lib/Store.ts';
import type { DrawingBridge } from './bridge.ts';
import { tintOf } from './inks.ts';
import { PAD } from './lines.ts';
import { Marks, type DrawnMark, type NotePlace } from './Marks.ts';

const EDGE = 8;
const WHOLE_LINE = 1.01;
const DRAWN_FROM = { strokeDasharray: WHOLE_LINE, '--len': WHOLE_LINE } as CSSProperties;

export function MarksLayer({ mac }: { mac: DrawingBridge }) {
  const [marks] = useState(() => new Marks());
  const { drawn, shift, isShown } = useStore(marks);
  useEffect(() => {
    mac.onMarks(marks.take);
    mac.onMarksShift(marks.move);
  }, [mac, marks]);
  const style = shift.x || shift.y ? { transform: `translate(${shift.x}px, ${shift.y}px)` } : undefined;
  const isOn = isShown ? '1' : '0';
  return (
    <>
      <div id="marks" data-on={isOn} aria-hidden="true">
        <svg style={style}>
          {drawn.map(each => (
            <MarkLines key={each.id} {...each} />
          ))}
        </svg>
      </div>
      <div id="notes" data-on={isOn} aria-hidden="true" style={style}>
        {drawn.map(
          ({ id, mark, note }) =>
            note && <Note key={id} text={mark.text ?? ''} place={note} color={mark.color} />,
        )}
      </div>
    </>
  );
}

function MarkLines({ mark, lines }: DrawnMark) {
  const { kind, x, y, w, h, color } = mark;
  const tint = tintOf(color);
  if (kind === 'highlight')
    return <rect x={x - 3} y={y - 2} width={w + 6} height={h + 4} rx={5} className="wash" style={tint} />;
  if (kind === 'ring')
    return (
      <rect
        x={x - PAD}
        y={y - PAD}
        width={w + PAD * 2}
        height={h + PAD * 2}
        rx={10}
        className="ring"
        style={tint}
      />
    );
  return lines.map(line => (
    <path key={line} d={line} pathLength={1} className="ink" style={{ ...DRAWN_FROM, ...tint }} />
  ));
}

function Note({ text, place, color }: { text: string; place: NotePlace; color?: string }) {
  const note = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = note.current;
    if (!element) return;
    const { offsetWidth: width, offsetHeight: height } = element;
    const left = Math.max(EDGE, Math.min(innerWidth - width - EDGE, place.left));
    const fits = place.top + height + EDGE <= innerHeight;
    const above = fits ? undefined : place.above;
    const lowest = Math.min(innerHeight - height - EDGE, place.top);
    const top = Math.max(EDGE, above === undefined ? lowest : above - height);
    element.style.setProperty('--from', above === undefined ? place.from : 'bottom left');
    Object.assign(element.style, { left: `${left}px`, top: `${top}px` });
  }, [place]);
  return (
    <div ref={note} className="note" style={tintOf(color)}>
      {text}
    </div>
  );
}
