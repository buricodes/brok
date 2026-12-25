import { readInline } from './inline.ts';
import { Kept, ONLY_MARK, withoutMarks } from './marks.ts';
import type { Block, BoxedBlock, Inline } from './types.ts';

const FENCE = /```(?:([^\n`]*)\n)?([\s\S]*?)(```|$)/g;
const HEADING = /^(#{1,4})\s+(.*)/;
const RULE = /^(-{3,}|\*{3,})\s*$/;
const TABLE_ROW = /^\|.*\|\s*$/;
const TABLE_ALIGN = /^\|?\s*:?-{2,}/;
const QUOTE = /^>\s?/;
const ITEM = /^\s*([-*+]|\d+[.)])\s+/;
const ITEM_GOES_ON = /^\s{2,}\S/;
const NEW_BLOCK = /^(#{1,4}\s|>|\s*([-*+]|\d+[.)])\s+)/;

export function readText(source: string): Block[] {
  let boxes = 0;
  const kept = new Kept<Inline>();
  const text = withoutMarks(source.replace(/\r/g, '')).replace(
    FENCE,
    (_, info: string | undefined, code: string, end: string) =>
      kept.keep({ kind: 'box', block: fencedBlock(info, code, end, boxes++) }),
  );
  return new Reader(text.split('\n'), kept).read();
}

function fencedBlock(info: string | undefined, code: string, end: string, place: number): BoxedBlock {
  const isJustOpened = info === undefined && !end && /^[\w+-]*$/.test(code);
  const name = (isJustOpened ? code : info) ?? '';
  if (/^\s*mermaid\b/i.test(name)) return { kind: 'drawing', source: code.trim(), isWhole: !!end };
  return { kind: 'code', info: name, source: isJustOpened ? '' : code, place };
}

class Reader {
  #lines: string[];
  #kept: Kept<Inline>;
  #at = 0;

  constructor(lines: string[], kept: Kept<Inline>) {
    this.#lines = lines;
    this.#kept = kept;
  }

  read() {
    const blocks: Block[] = [];
    while (this.#at < this.#lines.length) {
      if (this.#line.trim()) blocks.push(this.#readBlock());
      else this.#at++;
    }
    return blocks;
  }

  get #line() {
    return this.#lines[this.#at] ?? '';
  }

  #inline = (text: string) => readInline(text, this.#kept);

  #takeWhile(fits: (line: string) => boolean) {
    const taken: string[] = [];
    while (this.#at < this.#lines.length && fits(this.#line)) taken.push(this.#lines[this.#at++] ?? '');
    return taken;
  }

  #readBlock(): Block {
    const line = this.#line;
    const boxed = this.#boxOn(line);
    if (boxed) return this.#next(boxed);
    const heading = HEADING.exec(line);
    if (heading)
      return this.#next({
        kind: 'heading',
        level: heading[1]?.length ?? 1,
        content: this.#inline(heading[2] ?? ''),
      });
    if (RULE.test(line)) return this.#next({ kind: 'rule' });
    if (TABLE_ROW.test(line) && TABLE_ALIGN.test(this.#lines[this.#at + 1] ?? '')) return this.#readTable();
    if (QUOTE.test(line)) return this.#readQuote();
    if (ITEM.test(line)) return this.#readList();
    return this.#readParagraph();
  }

  #next(block: Block) {
    this.#at++;
    return block;
  }

  #boxOn(line: string) {
    const kept = this.#kept.at(ONLY_MARK.exec(line.trim())?.[1]);
    return typeof kept === 'object' && kept.kind === 'box' ? kept.block : undefined;
  }

  #readTable(): Block {
    const [head = [], align = [], ...rows] = [
      ...this.#lines.slice(this.#at, (this.#at += 2)),
      ...this.#takeWhile(line => TABLE_ROW.test(line)),
    ].map(cellsOf);
    const readCells = (cells: string[]) => cells.map(text => ({ text, content: this.#inline(text) }));
    return { kind: 'table', head: readCells(head), align, rows: rows.map(readCells) };
  }

  #readQuote(): Block {
    const lines = this.#takeWhile(line => QUOTE.test(line)).map(line => line.replace(QUOTE, ''));
    return { kind: 'quote', content: this.#inline(lines.join(' ')) };
  }

  #readList(): Block {
    const isOrdered = /^\s*\d/.test(this.#line);
    const items: string[] = [];
    for (const line of this.#takeWhile(line => ITEM.test(line) || ITEM_GOES_ON.test(line))) {
      if (ITEM.test(line)) items.push(withTickBox(line.replace(ITEM, '')));
      else items.push(`${items.pop() ?? ''} ${line.trim()}`);
    }
    return { kind: 'list', isOrdered, items: items.map(this.#inline) };
  }

  #readParagraph(): Block {
    const lines = this.#takeWhile(
      line => !!line.trim() && !NEW_BLOCK.test(line) && !TABLE_ROW.test(line) && !this.#boxOn(line),
    );
    if (!lines.length) lines.push(this.#lines[this.#at++] ?? '');
    return { kind: 'paragraph', lines: lines.map(this.#inline) };
  }
}

const withTickBox = (item: string) => item.replace(/^\[ \]\s/, '☐ ').replace(/^\[x\]\s/i, '☑ ');

const cellsOf = (row: string) =>
  row
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map(cell => cell.trim().replaceAll('\\|', '|'));
