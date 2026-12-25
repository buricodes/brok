import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { MessageText } from './MessageText.tsx';

afterEach(cleanup);

const draw = (text: string) => render(<MessageText>{text}</MessageText>).container;

test('draws paragraphs, lists, bold words, code and links', () => {
  const drawn = draw(
    'Hello **you**\n\n- one `two`\n* three\n[shop](https://example.com/a) https://example.com/b, end',
  );
  expect(drawn.querySelectorAll('p')).toHaveLength(2);
  expect(drawn.querySelectorAll('ul > li')).toHaveLength(2);
  expect(drawn.querySelector('b')?.textContent).toBe('you');
  expect(drawn.querySelector('li code')?.textContent).toBe('two');
  const links = [...drawn.querySelectorAll('a')];
  expect(links.map(link => link.getAttribute('href'))).toEqual([
    'https://example.com/a',
    'https://example.com/b,',
  ]);
  for (const link of links) expect(link).toMatchObject({ rel: 'noreferrer', target: '_blank' });
});

test.each([
  '<img src=x onerror=alert(1)>',
  '<script>alert(1)</script>',
  '**<svg onload=alert(1)>**',
  '`<iframe src=javascript:alert(1)>`',
  '- <a href="javascript:alert(1)">x</a>',
])('shows %s as plain words', attack => {
  const drawn = draw(attack);
  expect(drawn.querySelector('img,script,svg,iframe,a')).toBeNull();
  expect(drawn.textContent).toContain('<');
});

test.each([
  '[x](javascript:alert(1))',
  '[x](data:text/html,hi)',
  '[x](file:///etc/passwd)',
  '[x](//evil.example)',
  'javascript:alert(1)',
])('never makes a link of %s', attack => {
  expect(draw(attack).querySelector('a')).toBeNull();
});

test('a link cannot break out of its address', () => {
  const link = draw('[x](https://example.com/"onmouseover="alert(1)').querySelector('a');
  expect(link?.getAttributeNames().sort()).toEqual(['class', 'href', 'rel', 'target']);
});

test('a very long hostile text is drawn quickly', () => {
  const started = performance.now();
  draw('**a'.repeat(3000) + '`'.repeat(3000) + '['.repeat(3000));
  expect(performance.now() - started).toBeLessThan(1500);
});
