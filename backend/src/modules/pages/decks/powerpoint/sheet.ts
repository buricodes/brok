import fs from 'node:fs';
import path from 'node:path';
import type pptx from 'pptxgenjs';
import * as Platform from '../../../../lib/platform.ts';
import { PICTURE_TYPES } from '../../pictureTypes.ts';
import { pictureFile } from '../../repository.ts';
import { LOOKS } from '../../../../../shared/deckDrawing/index.ts';
import type { DeckLook, Slide } from '../../types.ts';

export const SHEET = { width: 13.333, height: 7.5 };
const DRAWN_WIDTH = 960;
const INCHES_PER_PIXEL = SHEET.width / DRAWN_WIDTH;
const POINTS_PER_PIXEL = (0.75 * 1280) / DRAWN_WIDTH;
const BOLD_FROM = 600;
const DARKENED = { color: '000000', transparency: 45 };

type Style = (typeof LOOKS)[DeckLook];
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Column {
  left: number;
  width: number;
}
export interface Sheet {
  sheet: pptx.default.Slide;
  slide: Slide;
  look: DeckLook;
  style: Style;
  pageId: string;
}

export const inches = (pixels: number) => pixels * INCHES_PER_PIXEL;
export const boxOf = (left: number, top: number, width: number, height: number): Box => ({
  x: inches(left),
  y: inches(top),
  w: inches(width),
  h: inches(height),
});
export const fontPoints = (pixels: number) => Math.round(pixels * POINTS_PER_PIXEL * 10) / 10;

const officeFont = (font: string) => (font === 'Helvetica Neue' ? 'Arial' : font);
export function officeStyle(look: DeckLook): Style {
  const style = LOOKS[look];
  return { ...style, font: officeFont(style.font), body: officeFont(style.body) };
}
export const isBold = (style: Style) => style.weight >= BOLD_FROM;
export const headingOptions = (style: Style) => ({
  fontFace: style.font,
  bold: isBold(style),
  color: style.fg,
  margin: 0,
  fit: 'shrink' as const,
});
export const bodyOptions = (style: Style) => ({
  fontFace: style.body,
  color: style.soft,
  margin: 0,
  fit: 'shrink' as const,
});

export function addPicture({ sheet, slide, pageId }: Sheet, box: Box, isDarkened = false) {
  const file = pictureFile(pageId, slide.picture!);
  const size: { width?: number; height?: number } = Platform.imageSize(file) || {};
  const type = PICTURE_TYPES[path.extname(slide.picture!)];
  sheet.addImage({
    data: `${type};base64,${fs.readFileSync(file).toString('base64')}`,
    altText: slide.alt || '',
    x: box.x,
    y: box.y,
    w: size.width || box.w,
    h: size.height || box.h,
    ...(size.width ? { sizing: { type: 'cover', x: 0, y: 0, w: box.w, h: box.h } } : {}),
  });
  if (isDarkened) sheet.addShape('rect', { ...box, fill: DARKENED });
}
