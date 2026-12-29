const once = (text: string) => text.replace(/(?<!!)!+(?=\s*`)/g, '').replace(/```\s*!+/g, '```');

export function withoutCommands(given: unknown) {
  let text = String(given ?? '');
  for (let left = once(text); left !== text; left = once(text)) text = left;
  return text;
}
