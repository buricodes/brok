import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';

const SHAPES = 'g.node, g.actor, rect.actor, g.cluster, .pieCircle, .task, .mindmap-node, .section';
const LINES =
  'path.flowchart-link, path.relation, path.transition, .edgePaths path, line[class^=messageLine], path.edge';
const MOST_SHAPES = 80;
const MOST_LINES = 120;
const APPEAR = [{ opacity: 0 }, { opacity: 1 }];

function lengthOf(line: SVGGeometryElement) {
  try {
    return line.getTotalLength();
  } catch {
    return 0;
  }
}

function drawLine(line: SVGGeometryElement, place: number) {
  const length = lengthOf(line);
  if (!length) return;
  const arrow = line.getAttribute('marker-end');
  line.removeAttribute('marker-end');
  const dashes = `${length} ${length}`;
  const drawing = line.animate(
    [
      { strokeDasharray: dashes, strokeDashoffset: length },
      { strokeDasharray: dashes, strokeDashoffset: 0 },
    ],
    {
      duration: 520,
      delay: 120 + Math.min(1000, place * 70),
      easing: 'cubic-bezier(.2,0,0,1)',
      fill: 'backwards',
    },
  );
  const putArrowBack = () => arrow && line.setAttribute('marker-end', arrow);
  drawing.finished.then(putArrowBack, putArrowBack);
}

export function inkDrawing(picture: SVGSVGElement) {
  if (prefersLessMotion()) return;
  [...picture.querySelectorAll(SHAPES)].slice(0, MOST_SHAPES).forEach((shape, place) =>
    shape.animate(APPEAR, {
      duration: 300,
      delay: Math.min(900, place * 60),
      easing: 'ease-out',
      fill: 'backwards',
    }),
  );
  picture
    .querySelectorAll('.edgeLabel')
    .forEach((label, place) =>
      label.animate(APPEAR, { duration: 240, delay: 320 + Math.min(900, place * 60), fill: 'backwards' }),
    );
  [...picture.querySelectorAll<SVGGeometryElement>(LINES)].slice(0, MOST_LINES).forEach(drawLine);
}
