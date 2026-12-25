import type { DeckLook, SlideBars, SlideContent, SlideTable } from '../decks.ts';
import {
  barsSize,
  barWidth,
  coverTitleSize,
  coverWordsSize,
  kindOf,
  numberColumns,
  numberWithUnit,
  quoteSize,
  tableSize,
  titleSize,
  wordsSize,
  type SlideKind,
} from './rules.ts';

const SAFE: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const safe = (words: string | null | undefined) =>
  (words ?? '').replace(/[&<>"']/g, letter => SAFE[letter] ?? letter);

const size = (ems: number) => ` style="font-size:${ems}em"`;
const under = (words: string | undefined, ems: number) =>
  words ? `<div class="dq-w"${size(ems)}><p>${safe(words)}</p></div>` : '';
const heading = (slide: SlideContent, isWide: boolean) =>
  `<h2${size(titleSize(slide, isWide))}>${safe(slide.title)}</h2>`;

function drawCover(slide: SlideContent, look: DeckLook) {
  const title = `<h1${size(coverTitleSize(slide, look))}>${safe(slide.title)}</h1>`;
  return title + under(slide.text, coverWordsSize(slide));
}

function drawQuote(slide: SlideContent) {
  const from = [slide.title, slide.text].filter(Boolean).join(', ');
  return `<h2 class="dq-q"${size(quoteSize(slide))}>“${safe(slide.quote)}”</h2><div class="dq-w"${size(20)}><p>${safe(from)}</p></div>`;
}

function drawTable({ text }: SlideContent, table: SlideTable) {
  const isNumbers = numberColumns(table);
  const side = (column: number) => (isNumbers[column] ? 'dq-r' : '');
  const names = table.head.map((name, column) => `<th class="${side(column)}">${safe(name)}</th>`);
  const rows = table.rows.map((row, line) => {
    const cells = table.head.map((_, column) => `<td class="${side(column)}">${safe(row[column])}</td>`);
    return `<tr class="${line === table.mark ? 'dq-hi' : ''}">${cells.join('')}</tr>`;
  });
  return `<table${size(tableSize(table))}><tr>${names.join('')}</tr>${rows.join('')}</table>${under(text, 17)}`;
}

function drawBars({ text }: SlideContent, { labels, values, unit, mark }: SlideBars) {
  const bars = values.map(
    (value, place) =>
      `<div class="${place === mark ? 'dq-hi' : ''}"><span>${safe(labels[place])}</span><i><u style="width:${barWidth(value, values)}"></u></i><b>${safe(numberWithUnit(value, unit))}</b></div>`,
  );
  return `<div class="dq-b"${size(barsSize(values.length))}>${bars.join('')}</div>${under(text, 17)}`;
}

function drawWords(slide: SlideContent, isWide: boolean) {
  const { text, points = [] } = slide;
  const words = text ? `<p>${safe(text).replace(/\n+/g, '<br>')}</p>` : '';
  const list = points.length ? `<ul>${points.map(point => `<li>${safe(point)}</li>`).join('')}</ul>` : '';
  return `<div class="dq-w"${size(wordsSize(slide, isWide))}>${words}${list}</div>`;
}

function drawInside(slide: SlideContent, kind: SlideKind, look: DeckLook, isWide: boolean) {
  if (kind === 'cover') return drawCover(slide, look);
  if (kind === 'quote') return drawQuote(slide);
  const title = heading(slide, isWide);
  if (kind === 'table' && slide.table) return title + drawTable(slide, slide.table);
  if (kind === 'bars' && slide.bars) return title + drawBars(slide, slide.bars);
  return title + drawWords(slide, isWide);
}

export function drawSlide(
  slide: SlideContent,
  place: number,
  look: DeckLook,
  pictureAddress: (name: string) => string,
) {
  const kind = kindOf(slide, place);
  const address = slide.picture && pictureAddress(slide.picture);
  const picture = address ? `<img class="dq-i" src="${safe(address)}" alt="${safe(slide.alt)}">` : '';
  const classes = [
    'dsl',
    `l-${look}`,
    `dq-${kind}`,
    ...(picture ? ['dq-pic'] : []),
    ...(place % 2 ? ['dq-odd'] : []),
  ];
  const inside = drawInside(slide, kind, look, !picture);
  return `<div class="${classes.join(' ')}"><div class="dsi">${picture}<div class="dq-t">${inside}</div></div></div>`;
}
