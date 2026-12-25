import { render } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Icon } from './Icon.tsx';

test('an icon is only decoration, so screen readers skip it', () => {
  const { container } = render(<Icon name="search" className="size-18" />);
  const drawing = container.querySelector('svg');
  expect(drawing?.getAttribute('aria-hidden')).toBe('true');
  expect(drawing?.getAttribute('class')).toBe('size-18');
});
