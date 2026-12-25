type ListKind = 'ul' | 'ol';

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const inlineToHtml = (text: string) =>
  escapeHtml(text)
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2">$1</a>');

function readListItem(line: string): { kind: ListKind; text: string } | null {
  const bullet = line.match(/^\s*[-*]\s+(.*)/);
  if (bullet) return { kind: 'ul', text: bullet[1]! };
  const numbered = line.match(/^\s*\d+[.)]\s+(.*)/);
  return numbered && { kind: 'ol', text: numbered[1]! };
}

function blockToHtml(line: string) {
  const heading = line.match(/^(#{1,3})\s+(.*)/);
  if (heading) {
    const tag = `h${heading[1]!.length}`;
    return `<${tag}>${inlineToHtml(heading[2]!)}</${tag}>`;
  }
  return line.trim() ? `<p>${inlineToHtml(line)}</p>` : '';
}

export function markdownToHtml(markdown: string) {
  let html = '';
  let openList: ListKind | null = null;
  const changeList = (kind: ListKind | null) => {
    if (kind === openList) return;
    if (openList) html += `</${openList}>`;
    if (kind) html += `<${kind}>`;
    openList = kind;
  };
  for (const line of markdown.split('\n')) {
    const item = readListItem(line);
    changeList(item?.kind ?? null);
    html += item ? `<li>${inlineToHtml(item.text)}</li>` : blockToHtml(line);
  }
  changeList(null);
  return html;
}

export const markdownToText = (markdown: string) =>
  markdown
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '$1 ($2)');
