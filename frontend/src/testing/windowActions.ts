import { vi } from 'vitest';
import type { WindowActions } from '@/lib/windowActions.ts';

export const standInActions = (): WindowActions => ({
  note: vi.fn(),
  openPlace: vi.fn(),
  openSettings: vi.fn(),
  lookCloser: vi.fn(),
  revealFile: vi.fn(),
  makePost: vi.fn(() => Promise.resolve()),
  toggleMenu: vi.fn(),
  closeMenu: vi.fn(),
});
