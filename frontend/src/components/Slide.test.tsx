import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { DECK_LOOKS, type DeckLook, type SlideContent } from '@shared/decks.ts';
import { drawSlide } from '@shared/deckDrawing/index.ts';
import { Slide } from './Slide.tsx';

afterEach(cleanup);

const ATTACK = '"><img src=x onerror=alert(1)>';
const SLIDES: Record<string, SlideContent> = {
  cover: { title: 'Tea plan', text: 'A short start' },
  'cover with a picture': { cover: true, title: 'Tea', picture: 'tea.png', alt: 'A cup' },
  words: { title: 'Points', text: 'One\n\nTwo', points: ['First', 'Second'] },
  'words with a picture': { title: 'Points', points: ['First'], picture: 'tea.png' },
  quote: { title: 'Someone', quote: 'Drink more tea', text: '2026' },
  table: {
    title: 'Costs',
    text: 'In pounds',
    table: {
      head: ['Name', 'Cost'],
      rows: [
        ['Tea', '£3'],
        ['Cake', '£12.50'],
      ],
      mark: 1,
    },
  },
  bars: { title: 'Bars', bars: { labels: ['A', 'B'], values: [3, -7.5], unit: '%', mark: 1 } },
  attack: {
    title: ATTACK,
    text: ATTACK,
    points: [ATTACK],
    picture: ATTACK,
    alt: ATTACK,
  },
  'attack in a table': { title: ATTACK, table: { head: [ATTACK], rows: [[ATTACK]] } },
  'attack in bars': { title: ATTACK, bars: { labels: [ATTACK], values: [1], unit: ATTACK } },
};

const drawnForPdf = (slide: SlideContent, place: number, look: DeckLook) => {
  const html = drawSlide(slide, place, look, name => `/brok/app/page-image/pg_1/${name}`);
  return new DOMParser().parseFromString(html, 'text/html').body;
};

const outline = (element: Element): unknown[] => [
  element.tagName,
  [...element.classList].filter(name => !name.startsWith('rounded')).sort(),
  element.getAttribute('src'),
  element.getAttribute('alt'),
  (element as HTMLElement).style.cssText,
  element.children.length ? [...element.children].map(outline) : element.textContent,
];

test.each(Object.entries(SLIDES))('%s is drawn like the slide in the PDF', (_, slide) => {
  for (const look of DECK_LOOKS)
    for (const place of [0, 1, 2]) {
      const { container } = render(<Slide slide={slide} place={place} look={look} deckId="pg_1" />);
      expect(outline(container).toString()).toBe(
        outline(drawnForPdf(slide, place, look))
          .toString()
          .replace(/^BODY/, 'DIV'),
      );
      expect(container.querySelector('[onerror]')).toBeNull();
      cleanup();
    }
});
