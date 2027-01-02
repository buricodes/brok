type ListKind = 'ul' | 'ol';

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const KEPT = /\\([\\*`[\]<#>+\-.)|])/g;
const HELD = /\ue000(\d+)\ue001/g;
const RULE = /^\s*(-{3,}|\*{3,})\s*$/;
const TABLE_LINE = /^\s*\|.*\|\s*$/;
const TABLE_RULE = /^\s*\|(\s*:?-{3,}:?\s*\|)+\s*$/;
const FENCE = /^\s*(`{3,})/;
const TASK = /^\[([ xX])\]\s+/;

function inlineToHtml(text: string) {
  const held: string[] = [];
  const hold = (html: string) => `\ue000${held.push(html) - 1}\ue001`;
  return escapeHtml(
    text
      .replace(KEPT, (_, letter) => hold(escapeHtml(letter)))
      .replace(/`([^`]+)`/g, (_, code) => hold(`<code>${escapeHtml(code)}</code>`)),
  )
    .replace(/!\[([^[\]]{0,1000})\]\((https?:[^()\s]{1,4000})\)/g, '<img src="$2" alt="$1">')
    .replace(/\[([^[\]]{1,2000})\]\(((?:https?|mailto):[^()\s]{1,4000})\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\w)/g, '$1<i>$2</i>')
    .replace(HELD, (_, position) => held[Number(position)]!)
    .replace(HELD, (_, position) => held[Number(position)]!);
}

function itemToHtml(text: string, hasCheckboxes: boolean) {
  const mark = hasCheckboxes && TASK.exec(text)?.[1];
  if (!mark) return { html: `<li>${inlineToHtml(text)}`, isTask: false };
  const box = `<input type="checkbox"${mark === ' ' ? '' : ' checked'}>`;
  return { html: `<li class="task-list-item">${box} ${inlineToHtml(text.replace(TASK, ''))}`, isTask: true };
}

function readListItem(line: string): { kind: ListKind; text: string; depth: number } | null {
  const [, space = '', mark = '', text = ''] = /^(\s*)([-*+]|\d+[.)])\s+(.*)/.exec(line) || [];
  return mark ? { kind: /\d/.test(mark) ? 'ol' : 'ul', text, depth: space.length } : null;
}

function lineToHtml(line: string) {
  const heading = line.match(/^(#{1,6})\s+(.*)/);
  if (heading) {
    const tag = `h${heading[1]!.length}`;
    return `<${tag}>${inlineToHtml(heading[2]!)}</${tag}>`;
  }
  if (RULE.test(line)) return '<hr>';
  const quote = line.match(/^>\s?(.*)/);
  if (quote) return `<blockquote>${inlineToHtml(quote[1]!)}</blockquote>`;
  return line.trim() ? `<p>${inlineToHtml(line.trim())}</p>` : '';
}

const cellsOf = (line: string) =>
  line
    .trim()
    .slice(1, -1)
    .split(/(?<!\\)\|/)
    .map(cell => inlineToHtml(cell.trim()));

function tableToHtml([head = '', , ...rows]: string[]) {
  const row = (line: string, tag: string) =>
    `<tr>${cellsOf(line)
      .map(cell => `<${tag}>${cell}</${tag}>`)
      .join('')}</tr>`;
  return `<table>${row(head, 'th')}${rows.map(line => row(line, 'td')).join('')}</table>`;
}

class Lists {
  #open: { kind: ListKind; depth: number }[] = [];
  readonly #hasCheckboxes: boolean;

  constructor(hasCheckboxes: boolean) {
    this.#hasCheckboxes = hasCheckboxes;
  }

  close(above = -1) {
    let html = '';
    while (this.#open.length && this.#open.at(-1)!.depth > above) html += `</li></${this.#open.pop()!.kind}>`;
    return html;
  }

  add({ kind, text, depth }: NonNullable<ReturnType<typeof readListItem>>) {
    const item = itemToHtml(text, this.#hasCheckboxes);
    let html = this.close(depth);
    const last = this.#open.at(-1);
    if (last?.depth === depth && last.kind === kind) return `${html}</li>${item.html}`;
    if (last?.depth === depth) html += this.close(depth - 1);
    this.#open.push({ kind, depth });
    return `${html}<${kind}${item.isTask ? ' class="contains-task-list"' : ''}>${item.html}`;
  }
}

function lengthOfBlock(lines: string[], from: number) {
  const fence = FENCE.exec(lines[from]!)?.[1];
  if (fence) {
    const end = lines.findIndex((line, at) => at > from && line.trim() === fence);
    return (end < 0 ? lines.length : end + 1) - from;
  }
  if (!TABLE_LINE.test(lines[from]!) || !TABLE_RULE.test(lines[from + 1] || '')) return 0;
  const end = lines.findIndex((line, at) => at > from && !TABLE_LINE.test(line));
  return (end < 0 ? lines.length : end) - from;
}

function blockToHtml(block: string[]) {
  if (!FENCE.test(block[0]!)) return tableToHtml(block);
  const isClosed = block.length > 1 && FENCE.test(block.at(-1)!);
  return `<pre><code>${escapeHtml(block.slice(1, isClosed ? -1 : undefined).join('\n'))}</code></pre>`;
}

export function markdownToHtml(markdown: string, { hasCheckboxes = false } = {}) {
  const lines = markdown.split('\n');
  const lists = new Lists(hasCheckboxes);
  let html = '';
  for (let at = 0; at < lines.length; at++) {
    const line = lines[at]!;
    const length = lengthOfBlock(lines, at);
    const item = length ? null : readListItem(line);
    if (item && !RULE.test(line)) html += lists.add(item);
    else if (length) {
      html += lists.close() + blockToHtml(lines.slice(at, at + length));
      at += length - 1;
    } else if (line.trim()) html += lists.close() + lineToHtml(line);
  }
  return html + lists.close();
}

export const markdownToText = (markdown: string) =>
  markdown
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*`{3,}.*\n?/gm, '')
    .replace(/^\s*\|(\s*:?-{3,}:?\s*\|)+\s*\n?/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(?<!\\)`([^`]+)`/g, '$1')
    .replace(/!\[([^[\]]{0,1000})\]\([^()\s]{1,4000}\)/g, '$1')
    .replace(/\[([^[\]]{1,2000})\]\(((?:https?|mailto):[^()\s]{1,4000})\)/g, '$1 ($2)')
    .replace(KEPT, '$1');
