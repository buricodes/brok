import { wordsSize } from '../../../../../shared/deckDrawing/index.ts';
import { bodyOptions, boxOf, fontPoints, headingOptions } from './sheet.ts';
import type { Column, Sheet } from './sheet.ts';

const WIDEST_TEXT = 760;
const TEXT_ENDS = 496;
const LINE_OPTIONS = { breakLine: true, paraSpaceAfter: 8 };
const BULLET = { characterCode: '2013', indent: 16 };

function quoteSize(quote: string) {
  if (quote.length > 160) return 30;
  return quote.length > 90 ? 38 : 48;
}

export function drawQuote({ sheet, slide, style }: Sheet, { left, width }: Column) {
  const quote = slide.quote!;
  sheet.addText(`“${quote}”`, {
    ...headingOptions(style),
    ...boxOf(left, 90, width, 280),
    valign: 'bottom',
    fontSize: fontPoints(quoteSize(quote)),
  });
  sheet.addText([slide.title, slide.text].filter(Boolean).join(', '), {
    ...bodyOptions(style),
    ...boxOf(left, 390, width, 60),
    valign: 'top',
    fontSize: fontPoints(20),
  });
}

export function drawText({ sheet, slide, style }: Sheet, { left, width }: Column, top: number) {
  const isWide = !slide.picture;
  const paragraphs = slide.text ? slide.text.split(/\n+/) : [];
  const lines = [
    ...paragraphs.map(text => ({ text, options: { ...LINE_OPTIONS } })),
    ...(slide.points || []).map(text => ({ text, options: { bullet: { ...BULLET }, ...LINE_OPTIONS } })),
  ];
  sheet.addText(lines, {
    ...bodyOptions(style),
    ...boxOf(left, top, isWide ? WIDEST_TEXT : width, TEXT_ENDS - top),
    valign: 'top',
    fontSize: fontPoints(wordsSize(slide, isWide)),
  });
}
