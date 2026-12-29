import type { FaceParts } from './FaceMotion.ts';
import type { ThreadParts } from './Thread.ts';

export interface Parts extends FaceParts {
  mic: ThreadParts;
  speaker: ThreadParts;
  beads: SVGPathElement;
  sparks: SVGPathElement;
}

export function partsOf(svg: SVGSVGElement): Parts {
  function find<Part extends SVGElement>(name: string) {
    const part = svg.querySelector<Part>(`[data-part="${name}"]`);
    if (!part) throw new Error(`The threads have no part called ${name}`);
    return part;
  }
  const thread = (side: string): ThreadParts => ({
    near: find(`${side}-near`),
    far: find(`${side}-far`),
    glow: find(`${side}-glow`),
  });
  return {
    halo: find('halo'),
    face: find('face'),
    eyes: svg.querySelector<SVGGElement>('[data-part="eyes"]'),
    mic: thread('mic'),
    speaker: thread('speaker'),
    beads: find('beads'),
    sparks: find('sparks'),
  };
}
