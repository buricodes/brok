import { ClaudeLine } from './claudeLine.ts';

const KEPT_MS = 3 * 60_000;

let spare: ClaudeLine | null = null;
let timer: NodeJS.Timeout | undefined;

function drop() {
  clearTimeout(timer);
  const old = spare;
  spare = null;
  return old;
}

export function prepareLine(model: string) {
  if (spare && !spare.isClosed && spare.model === model) return;
  drop()?.close();
  spare = new ClaudeLine(model);
  timer = setTimeout(() => drop()?.close(), KEPT_MS);
  timer.unref();
}

export function takeLine(model: string) {
  const line = drop();
  if (line && !line.isClosed && line.model === model) return line;
  line?.close();
  return new ClaudeLine(model);
}
