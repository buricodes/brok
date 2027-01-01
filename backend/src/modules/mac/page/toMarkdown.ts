import { Inline, inlineAmong, isInline, plainText } from './inline.ts';
import { isFurniture, kidsOf } from './mainPart.ts';
import type { PageNode } from './types.ts';

const LEFT_OUT = new Set(['TextField', 'SearchField', 'ComboBox', 'PopUpButton', 'MenuButton', 'Slider']);
const LONG_ENOUGH = 60;
const DEEPEST_HEADING = 6;
const STARTS_LIKE_MARK = /^(\s*)(#{1,6}\s|[-+]\s|>|\d+[.)]\s)/;

const CARRIES_ON = /^[.,;:!?)\]](\s|$)/;
const ENDS_IN_WORDS = /^(?![#|`]|---$)[\s\S]*[\p{L}\p{N})\]*"”]$/u;

const indent = (text: string, by: string) => text.replace(/\n(?!\n|$)/g, `\n${by}`);
const keepPlain = (line: string) =>
  line.replace(STARTS_LIKE_MARK, (all, space, mark) =>
    /^\d/.test(mark) ? `${space}${mark.replace(/[.)]/, '\\$&')}` : `${space}\\${mark}`,
  );

class Writer {
  readonly #inline: Inline;

  constructor(page?: string) {
    this.#inline = new Inline(page);
  }

  blocks(nodes: PageNode[]): string[] {
    const written: string[] = [];
    let run: PageNode[] = [];
    const endRun = () => {
      const text = this.#paragraph(run);
      if (CARRIES_ON.test(text) && ENDS_IN_WORDS.test(written.at(-1) || ''))
        written.push(written.pop()! + text);
      else if (text) written.push(text);
      run = [];
    };
    const isInLine = inlineAmong(nodes);
    for (const node of nodes) {
      if (isInLine(node) && !this.#holdsBlocks(node)) run.push(node);
      else {
        endRun();
        written.push(...this.#block(node));
      }
    }
    endRun();
    return written.filter(text => text.trim());
  }

  #holdsBlocks = (node: PageNode): boolean =>
    node.role === 'Link' && kidsOf(node).some(kid => !isInline(kid) && kid.role !== 'Group');

  #paragraph(nodes: PageNode[]) {
    return this.#inline
      .write(nodes)
      .split('\n')
      .map(line => keepPlain(line.replace(/[ \t\u00a0]+/g, ' ').trim()))
      .filter(Boolean)
      .join('  \n');
  }

  #oneLine(node: PageNode): string {
    return this.blocks(kidsOf(node)).join(' ').replace(/\s+/g, ' ').trim();
  }

  #cell(cell: PageNode): string {
    return this.blocks(kidsOf(cell))
      .map(text => text.replace(/^\s*[-*] /, '').replace(/\n {0,40}[-*] /g, ', '))
      .join(' ')
      .replace(/\s+/g, ' ')
      .replace(/\|/g, '\\|')
      .trim();
  }

  #block(node: PageNode): string[] {
    const { role } = node;
    if (isFurniture(node) || LEFT_OUT.has(role)) return [];
    if (role === 'Heading') return this.#heading(node);
    if (role === 'List' && kidsOf(node).length) return [this.#list(node)];
    if (role === 'Table') return this.#table(node);
    if (role === 'Splitter') return ['---'];
    if (role === 'Button' || role === 'DisclosureTriangle') return this.#button(node);
    if (role === 'TextArea' && !kidsOf(node).length) return [node.text || ''];
    const code = this.#code(node);
    return code ? [code] : this.blocks(kidsOf(node));
  }

  #heading(node: PageNode) {
    const text = this.#oneLine(node) || node.title || '';
    const level = Math.min(Math.max(Math.round(node.level || 1), 1), DEEPEST_HEADING);
    return text ? [`${'#'.repeat(level)} ${text}`] : [];
  }

  #list(list: PageNode) {
    let count = 0;
    const items = kidsOf(list).map(item => {
      const marker = kidsOf(item).find(({ role }) => role === 'ListMarker')?.text || '';
      const number = /^\s*(\d+)/.exec(marker)?.[1];
      const mark = number ? `${number}. ` : '- ';
      const blocks = this.blocks(item.role === 'Group' ? kidsOf(item) : [item]);
      if (!blocks.length) return '';
      count++;
      return mark + indent(blocks.join('\n'), ' '.repeat(mark.length));
    });
    return count ? items.filter(Boolean).join('\n') : '';
  }

  #table(table: PageNode) {
    const rows = kidsOf(table)
      .filter(({ role }) => role === 'Row')
      .map(row => kidsOf(row).map(cell => this.#cell(cell)))
      .filter(row => row.length);
    const width = Math.max(0, ...rows.map(row => row.length));
    if (!width) return this.blocks(kidsOf(table));
    const lines = rows.map(
      row => `| ${Array.from({ length: width }, (_, at) => row[at] || '').join(' | ')} |`,
    );
    return [[lines[0], `|${' --- |'.repeat(width)}`, ...lines.slice(1)].join('\n')];
  }

  #button(node: PageNode) {
    const text = (plainText(node) || node.title || '').replace(/\s+/g, ' ').trim();
    if (node.open !== undefined) return text ? [`**${text}**`] : [];
    return text.length >= LONG_ENOUGH ? this.blocks(kidsOf(node)) : [];
  }

  #code(node: PageNode) {
    const [only, ...others] = kidsOf(node);
    if (!only || others.length || only.kind !== 'CodeStyleGroup') return '';
    const text = plainText(only).replace(/\n$/, '');
    if (!text.includes('\n')) return '';
    const fence = '`'.repeat(Math.max(3, ...[...text.matchAll(/`+/g)].map(([ticks]) => ticks.length + 1)));
    return `${fence}\n${text}\n${fence}`;
  }
}

export const toMarkdown = (root: PageNode, page?: string) => new Writer(page).blocks([root]).join('\n\n');
