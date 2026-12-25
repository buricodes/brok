import { LOOKS, SLIDE_STYLE, drawSlide } from '../../../../shared/deckDrawing/index.ts';
import type { DeckLook, Slide } from '../types.ts';

const GRID_STYLE = 'body{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:8px}';
const SHEET_STYLE =
  '@page{size:1280px 720px;margin:0}.dsl{width:1280px!important;height:720px;break-after:page;break-inside:avoid}.dsl:last-child{break-after:auto}';

interface PrintOptions {
  look: DeckLook;
  isGrid: boolean;
  addressOf: (picture: string) => string;
}
export function printSlides(slides: Slide[], { look, isGrid, addressOf }: PrintOptions) {
  const background = isGrid ? '#222' : `#${LOOKS[look].bg}`;
  const drawn = slides.map((slide, index) => drawSlide(slide, index, look, addressOf)).join('');
  return `<style>html,body{margin:0;padding:0;background:${background}}${isGrid ? GRID_STYLE : SHEET_STYLE}${SLIDE_STYLE}</style>${drawn}`;
}
