import { parseIfText } from '../words.ts';
import { checkSlide } from './checkSlide.ts';
import type { Slide, SlideDraft, SlideEdit } from '../types.ts';

const MOST_SLIDES = 40;

export const slidesAsText = (slides: Slide[]) => JSON.stringify(slides, null, 1);

export function checkSlides(given: unknown, pictures: string[]): Slide[] {
  const drafts = parseIfText(given);
  if (!Array.isArray(drafts) || !drafts.length)
    throw new Error('Pass slides, a list with at least one slide.');
  if (drafts.length > MOST_SLIDES) throw new Error(`A deck can have up to ${MOST_SLIDES} slides.`);
  const slides = drafts.map((draft: SlideDraft, index) => checkSlide(draft, index + 1));
  for (const [index, { picture }] of slides.entries())
    if (picture && !pictures.includes(picture))
      throw new Error(`Slide ${index + 1} uses the picture ${picture}, which is not in images.`);
  return slides;
}

function changeFields(slide: SlideDraft | undefined, changes: SlideDraft | undefined) {
  const fields = Object.entries({ ...slide, ...(changes || {}) });
  return Object.fromEntries(fields.filter(([, value]) => value !== null)) as SlideDraft;
}

function moveSlide(slides: SlideDraft[], from: number, to: unknown) {
  const [slide] = slides.splice(from, 1) as [SlideDraft];
  const wanted = Number(to) - 1 || 0;
  slides.splice(Math.max(0, Math.min(slides.length, wanted)), 0, slide);
}

function applyEdit(slides: SlideDraft[], edit: SlideEdit) {
  const slideNumber = Number(edit.slide);
  const lowest = edit.do === 'add' ? 0 : 1;
  if (!Number.isInteger(slideNumber) || slideNumber < lowest || slideNumber > slides.length)
    throw new Error(`There is no slide ${edit.slide}. Nothing was changed.`);
  const index = slideNumber - 1;
  if (edit.do === 'remove') slides.splice(index, 1);
  else if (edit.do === 'add') slides.splice(slideNumber, 0, edit.content || {});
  else if (edit.do === 'move') moveSlide(slides, index, edit.to);
  else slides[index] = changeFields(slides[index], edit.content);
}

export function editSlides(slides: Slide[], given: string | SlideEdit | SlideEdit[]): SlideDraft[] {
  const edited: SlideDraft[] = slides.map(slide => ({ ...slide }));
  const edits = ([] as SlideEdit[]).concat(parseIfText(given) as SlideEdit | SlideEdit[]);
  for (const edit of edits) applyEdit(edited, edit);
  return edited;
}
