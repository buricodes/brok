import pptx from 'pptxgenjs';
import { kindOf, titleSize } from '../../../../../shared/deckDrawing/index.ts';
import { drawCover } from './coverSheet.ts';
import { drawBars, drawTable } from './dataSheets.ts';
import { SHEET, addPicture, boxOf, fontPoints, headingOptions, officeStyle } from './sheet.ts';
import { drawQuote, drawText } from './wordSheets.ts';
import type { DeckLook, Slide, StoredPage } from '../../types.ts';
import type { Column, Sheet } from './sheet.ts';

const LAYOUT = 'W';
const WHOLE_WIDTH: Column = { left: 56, width: 848 };
const LEFT_OF_PICTURE: Column = { left: 56, width: 394 };
const RIGHT_OF_PICTURE: Column = { left: 520, width: 388 };
const HEADING = { top: 52, topWithText: 120, topWithTextAlone: 84, tallest: 170, gap: 24 };
const LETTER_WIDTH = 0.52;
const LINE_HEIGHT = 1.16;

function newDocument(title: string) {
  const document = new (pptx as unknown as typeof pptx.default)();
  document.defineLayout({ name: LAYOUT, ...SHEET });
  document.layout = LAYOUT;
  document.title = title;
  document.author = 'Brok';
  document.company = '';
  return document;
}

function pictureBeside(look: DeckLook, isOnRight: boolean) {
  if (look === 'calm') return boxOf(isOnRight ? 492 : 52, 52, 416, 436);
  return boxOf(isOnRight ? 490 : 0, 0, 470, 540);
}

function headingTop(isText: boolean, isWide: boolean) {
  if (!isText) return HEADING.top;
  return isWide ? HEADING.topWithTextAlone : HEADING.topWithText;
}

function drawHeading({ sheet, slide, style }: Sheet, { left, width }: Column, top: number) {
  const size = titleSize(slide, !slide.picture);
  const lines = Math.ceil((slide.title.length * size * LETTER_WIDTH) / width);
  const height = Math.min(HEADING.tallest, lines * size * LINE_HEIGHT + 6);
  sheet.addText(slide.title, {
    ...headingOptions(style),
    ...boxOf(left, top, width, height),
    valign: 'top',
    fontSize: fontPoints(size),
  });
  return top + height + HEADING.gap;
}

function drawSlide(document: pptx.default, drawn: Sheet, index: number) {
  const { sheet, slide, look, style } = drawn;
  const kind = kindOf(slide, index);
  sheet.background = { color: style.bg };
  if (slide.note) sheet.addNotes(slide.note);
  if (kind === 'cover') return drawCover(drawn);

  let column = WHOLE_WIDTH;
  if (slide.picture) {
    const isOnRight = index % 2 === 1;
    addPicture(drawn, pictureBeside(look, isOnRight));
    column = isOnRight ? LEFT_OF_PICTURE : RIGHT_OF_PICTURE;
  }
  if (kind === 'quote') return drawQuote(drawn, column);

  const top = drawHeading(drawn, column, headingTop(kind === 'text', !slide.picture));
  if (kind === 'table') return drawTable(drawn, column, top);
  if (kind === 'bars') return drawBars(document, drawn, column, top);
  drawText(drawn, column, top);
}

export async function makePowerPoint(page: StoredPage, slides: Slide[], look: DeckLook) {
  const document = newDocument(page.title);
  const style = officeStyle(look);
  slides.forEach((slide, index) =>
    drawSlide(document, { sheet: document.addSlide(), slide, look, style, pageId: page.id }, index),
  );
  return Buffer.from((await document.write({ outputType: 'nodebuffer' })) as Buffer);
}
