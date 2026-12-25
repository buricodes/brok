import { expect, test } from 'vitest';
import { cleanDrawing } from './cleanDrawing.ts';

const clean = (inside: string, marks = 'viewBox="0 0 99.2 50"') =>
  cleanDrawing(`<svg ${marks}>${inside}</svg>`);

test.each([
  '<script>alert(1)</script>',
  '<foreignObject><img src=x onerror=alert(1)></foreignObject>',
  '<iframe src="https://bad.example"></iframe>',
  '<image href="https://bad.example/x.png" />',
  '<use href="https://bad.example/x.svg#a" />',
  '<animate attributeName="href" to="javascript:alert(1)" />',
  '<set attributeName="onclick" to="alert(1)" />',
  '<g><object data="x"></object><embed src="x"></g>',
])('%s leaves nothing behind', attack => {
  expect(clean(attack).querySelectorAll('*:not(g)')).toHaveLength(0);
});

test('no part listens, points outside or loads anything', () => {
  const drawing = clean(
    `<a href="javascript:alert(1)" xlink:href="https://bad.example"><rect onclick="alert(1)" OnLoad="x" fill="url(https://bad.example/x)" style="fill:u\\72l(//bad.example)"/></a>
     <path marker-end="url(#arrow)" href="#here" style="fill:url('#own')"/>`,
    'viewBox="0 0 9 9" onload="alert(1)"',
  );
  expect(drawing.outerHTML).not.toMatch(/bad\.example|javascript|onclick|onload/i);
  const path = drawing.querySelector('path');
  expect(path?.getAttribute('marker-end')).toBe('url(#arrow)');
  expect(path?.getAttribute('href')).toBe('#here');
  expect(path?.getAttribute('style')).toContain('#own');
});

test('styles keep their rules and lose their addresses', () => {
  const drawing = clean(
    '<style>@import url("https://bad.example/a.css"); .a{fill:url(https://bad.example/b)} .b{fill:url(#g)} .c{background:image-set("https://bad.example/c" 1x)} .d{fill:u\\000072l(//bad.example)}</style>',
  );
  const styles = drawing.querySelector('style')?.textContent ?? '';
  expect(styles).not.toContain('@import');
  expect(styles).not.toMatch(/url\((?!#)|image-set/);
  expect(styles).toContain('.b{fill:url(#g)}');
});

test('shapes no longer look like something the picture viewer opens', () => {
  const drawing = clean('<style>[data-look="neo"].x{fill:red}</style><g data-look="neo"></g>');
  expect(drawing.querySelector('[data-look]')).toBeNull();
  expect(drawing.querySelector('[data-drawn-as=neo]')).not.toBeNull();
  expect(drawing.querySelector('style')?.textContent).toBe('[data-drawn-as="neo"].x{fill:red}');
});

test('a drawing gets its own size and fits a narrow message', () => {
  const drawing = clean('<g></g>');
  expect([drawing.getAttribute('width'), drawing.getAttribute('height')]).toEqual(['100', '50']);
  expect(drawing.style.maxWidth).toBe('100%');
});

test('words without a drawing are refused', () => {
  expect(() => cleanDrawing('<b>no</b>')).toThrow('No drawing');
});
