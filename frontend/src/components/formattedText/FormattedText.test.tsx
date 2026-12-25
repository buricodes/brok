import { fireEvent, render } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { standInForBrok } from '@/testing/access.tsx';
import { FormattedText } from './FormattedText.tsx';

const UNSAFE =
  'script, iframe, object, embed, svg, style, link, form, [onerror], [onload], [onclick], [srcdoc]';

const ATTACKS = [
  '<script>window.hit = 1</script>',
  '<img src=x onerror="window.hit = 1">',
  '<svg onload="window.hit = 1"></svg>',
  '**<iframe srcdoc="<script>1</script>"></iframe>**',
  '# <style>*{display:none}</style>',
  '| <img src=x onerror=1> | b |\n| -- | -- |\n| <script>1</script> | c |',
  '> <form action="https://bad.example"><input></form>',
  '- <object data="x"></object>',
  '```html\n<script>window.hit = 1</script>\n```',
  '`<embed src=x>`',
  '[x" onclick="window.hit = 1](https://a.example)',
];
const BAD_LINKS = [
  '[x](javascript:alert(1))',
  '[x](JaVaScRiPt:alert(1))',
  '[x](data:text/html,<script>1</script>)',
  '[x](file:///etc/passwd)',
  '[x](vbscript:1)',
  '[x](/brok/app/task-move)',
];

beforeEach(() => {
  standInForBrok(() => ({}));
});

const show = (text: string) => render(<FormattedText text={text} />).container;

test.each(ATTACKS)('%s stays words', attack => {
  const shown = show(attack);
  expect(shown.querySelectorAll(UNSAFE)).toHaveLength(0);
  expect(shown.textContent).not.toBe('');
});

test.each(BAD_LINKS)('%s is not a link that can be pressed', attack => {
  for (const link of show(attack).querySelectorAll('a')) expect(link.href).toMatch(/^(https?|mailto):/);
});

test('web links open outside without telling where they came from', () => {
  const link = show('[here](https://a.example/x?a=1&b=2)').querySelector('a');
  expect(link?.getAttribute('href')).toBe('https://a.example/x?a=1&b=2');
  expect(link?.target).toBe('_blank');
  expect(link?.rel).toContain('noreferrer');
});

test('a picture with a script address gets no address', () => {
  expect(show('![x](javascript:alert(1))').querySelector('img')?.hasAttribute('src') ?? false).toBe(false);
});

test('marks used inside the reader cannot be forged by the text', () => {
  const shown = show('\u0000' + '0\u0001 and `code` and \u00001\u0001');
  expect(shown.querySelectorAll('code')).toHaveLength(1);
  expect(shown.textContent).toContain('code');
});

test('bold, lists, headings and tables become real elements', () => {
  const shown = show('# Plan\n**now** and *then*\n\n- one\n- [x] two\n\n| a | b |\n| -- | -- |\n| 1 | 2 |');
  expect(shown.querySelector('h1')?.textContent).toBe('Plan');
  expect(shown.querySelector('b')?.textContent).toBe('now');
  expect([...shown.querySelectorAll('li')].map(item => item.textContent)).toEqual(['one', '☑ two']);
  expect(shown.querySelectorAll('td')).toHaveLength(2);
});

test('a picture from the web comes through Brok, and is a link when it cannot be shown', () => {
  const shown = show('![A chart](https://shop.example/chart.png)');
  const picture = shown.querySelector('img') as HTMLImageElement;
  expect(picture.getAttribute('src')).toBe(
    '/brok/app/outside-picture?link=https%3A%2F%2Fshop.example%2Fchart.png',
  );
  fireEvent.error(picture);
  expect(shown.querySelector('img')).toBeNull();
  const link = shown.querySelector('a') as HTMLAnchorElement;
  expect([link.getAttribute('href'), link.textContent]).toEqual([
    'https://shop.example/chart.png',
    'A chart',
  ]);
});
