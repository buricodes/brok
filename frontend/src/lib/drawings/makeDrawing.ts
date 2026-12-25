import { cleanDrawing } from './cleanDrawing.ts';
import { LONGEST_DRAWING } from './drawingLook.ts';
import { DrawingPartMissing, loadMermaid } from './mermaid.ts';

export type Drawn = { isBroken: false; picture: SVGSVGElement } | { isBroken: true };

const MOST_KEPT = 60;
const OWN_SETTINGS = [/^\s*---\n[\s\S]*?\n---\s*\n/, /%%\{[\s\S]*?\}%%/g];
const kept = new Map<string, Drawn>();
const inProgress = new Map<string, Promise<Drawn | null>>();
let latest: Promise<unknown> = Promise.resolve();
let count = 0;

const plainSource = (source: string) =>
  OWN_SETTINGS.reduce((text, settings) => text.replace(settings, ''), source).trim();

async function draw(source: string) {
  const mermaid = await loadMermaid();
  const text = plainSource(source);
  if (text.length > LONGEST_DRAWING) throw new Error('Too long to draw');
  const id = `drawing-in-chat-${++count}`;
  try {
    return cleanDrawing((await mermaid.render(id, text)).svg);
  } finally {
    document.getElementById(`d${id}`)?.remove();
  }
}

async function drawAndKeep(source: string): Promise<Drawn | null> {
  try {
    const drawn: Drawn = { isBroken: false, picture: await draw(source) };
    kept.set(source, drawn);
  } catch (problem) {
    if (problem instanceof DrawingPartMissing) return null;
    kept.set(source, { isBroken: true });
  }
  const [oldest] = kept.keys();
  if (kept.size > MOST_KEPT && oldest !== undefined) kept.delete(oldest);
  return kept.get(source) ?? null;
}

export const keptDrawing = (source: string) => kept.get(source);

export function makeDrawing(source: string) {
  const known = inProgress.get(source);
  if (known) return known;
  const job = latest.then(() => drawAndKeep(source)).finally(() => inProgress.delete(source));
  inProgress.set(source, job);
  latest = job;
  return job;
}
