import { StrictMode, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

export function mountWindow(content: ReactNode) {
  const place = document.createElement('div');
  place.style.display = 'contents';
  document.body.append(place);
  const root = createRoot(place);
  flushSync(() => root.render(<StrictMode>{content}</StrictMode>));
}
