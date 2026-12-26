const LIST_LINE = /^(\s*)([-*•]|\d{1,3}[.)]|>)( +)(.*)$/;

function markAfter(mark: string) {
  const number = parseInt(mark, 10);
  return Number.isNaN(number) ? mark : `${number + 1}${mark.at(-1)}`;
}

export function nextListLine(before: string) {
  const line = before.slice(before.lastIndexOf('\n') + 1);
  const [, indent = '', mark = '', space = '', words = ''] = LIST_LINE.exec(line) ?? [];
  if (!mark) return null;
  if (!words.trim()) return { removed: line.length, added: '' };
  return { removed: 0, added: `\n${indent}${markAfter(mark)}${space}` };
}
