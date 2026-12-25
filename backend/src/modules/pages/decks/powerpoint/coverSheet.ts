import { coverTitleSize } from '../../../../../shared/deckDrawing/index.ts';
import { addPicture, bodyOptions, boxOf, fontPoints, headingOptions, isBold } from './sheet.ts';
import type { DeckLook } from '../../types.ts';
import type { Box, Sheet } from './sheet.ts';

const SUBTITLE_SIZE = 22;
const SUBTITLE_ON_PICTURE = 'EEEEEE';
const WORDS_WITHOUT_PICTURE = boxOf(56, 120, 848, 300);
const WORDS_BESIDE_PICTURE: Record<DeckLook, Box> = {
  calm: boxOf(56, 90, 384, 360),
  magazine: boxOf(56, 318, 848, 194),
  night: boxOf(56, 120, 848, 372),
};
const PICTURE: Record<DeckLook, Box> = {
  calm: boxOf(480, 0, 480, 540),
  magazine: boxOf(0, 0, 960, 300),
  night: boxOf(0, 0, 960, 540),
};

function subtitle({ slide, look, style }: Sheet) {
  if (!slide.text) return [];
  const isOnPicture = !!slide.picture && look === 'night';
  const options = {
    fontSize: fontPoints(SUBTITLE_SIZE),
    fontFace: bodyOptions(style).fontFace,
    color: isOnPicture ? SUBTITLE_ON_PICTURE : style.soft,
    paraSpaceBefore: 14,
  };
  return [{ text: slide.text, options }];
}

export function drawCover(drawn: Sheet) {
  const { sheet, slide, look, style } = drawn;
  if (slide.picture) addPicture(drawn, PICTURE[look], look === 'night');
  const title = {
    text: slide.title,
    options: {
      fontSize: fontPoints(coverTitleSize(slide, look)),
      fontFace: headingOptions(style).fontFace,
      bold: isBold(style),
      color: style.fg,
      breakLine: !!slide.text,
    },
  };
  sheet.addText([title, ...subtitle(drawn)], {
    ...(slide.picture ? WORDS_BESIDE_PICTURE[look] : WORDS_WITHOUT_PICTURE),
    margin: 0,
    valign: look === 'night' ? 'bottom' : 'middle',
    fit: 'shrink',
  });
}
