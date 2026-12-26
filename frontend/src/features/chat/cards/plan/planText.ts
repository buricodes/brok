import type { Plan } from '@shared/handyCards.ts';

export type PlanPart = string | { words: string; place: number };

export function partsOf({ text, list }: Plan): PlanPart[] {
  const parts: PlanPart[] = [];
  let from = 0;
  list.forEach(({ words }, place) => {
    const at = text.indexOf(words, from);
    if (at < 0) return;
    if (at > from) parts.push(text.slice(from, at));
    parts.push({ words, place });
    from = at + words.length;
  });
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}
