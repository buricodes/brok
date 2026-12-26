export function wholeSentences(text: string, longest: number) {
  if (text.length <= longest) return text;
  const start = text.slice(0, longest + 1);
  const end = [...start.matchAll(/[.!?…]["')\]]?(?=\s)/g)].at(-1);
  if (end) return start.slice(0, end.index + end[0].length);
  return start.slice(0, longest + 1).replace(/\s*\S*$/, '') || text.slice(0, longest);
}
