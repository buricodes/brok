import { changed } from '../changes.ts';
import type { Visit } from './types.ts';

let visit: Visit | null = null;

export const visitNow = () => visit;
export function setVisit(next: Visit | null) {
  visit = next;
  changed();
}
export function changeVisit(part: Partial<Visit>) {
  if (!visit) return;
  Object.assign(visit, part);
  changed();
}
export function describeVisit() {
  if (!visit) return null;
  const { key, title, state, mayAnswer } = visit;
  return { key, title, state, mayAnswer };
}
