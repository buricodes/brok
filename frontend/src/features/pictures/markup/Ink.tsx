import type { Picture } from './MarkUp.ts';
import type { Mark, Point } from './sheet.ts';

interface InkProps {
  marks: Mark[];
  line: Point[] | null;
  picture: Picture;
}

function pathOf(line: Point[], { width, height }: Picture) {
  const spots = line.map(([x, y]) => `${+(x * width).toFixed(1)} ${+(y * height).toFixed(1)}`);
  return spots.length === 1 ? `M${spots[0]}l.01 0` : `M${spots.join('L')}`;
}
const percent = (share: number) => `${(share * 100).toFixed(2)}%`;

export function Ink({ marks, line, picture }: InkProps) {
  const lines = [...marks.flatMap(mark => mark.lines), ...(line ? [line] : [])];
  return (
    <>
      <svg
        viewBox={`0 0 ${picture.width} ${picture.height}`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full fill-none stroke-pink stroke-[4.5]"
      >
        {lines.map((points, place) => (
          <path
            key={place}
            d={pathOf(points, picture)}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      {marks.map(({ id, x, y }, place) => (
        <span
          key={id}
          style={{ left: percent(x), top: percent(y) }}
          className="pointer-events-none absolute -m-14 size-28 animate-pin-drop rounded-half bg-marker text-center font-system text-small leading-28 font-semibold text-white shadow-pin"
        >
          {place + 1}
        </span>
      ))}
    </>
  );
}
