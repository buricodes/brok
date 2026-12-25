export const withoutCommands = (text: unknown) =>
  String(text ?? '')
    .replace(/!(?=\s*`)/g, '')
    .replace(/```\s*!/g, '```');
