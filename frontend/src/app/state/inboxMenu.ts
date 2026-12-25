import type { MenuOf } from '@/features/inbox/index.ts';

let menuOf: MenuOf | null = null;

export const inboxMenu = {
  offer: (given: MenuOf | null) => void (menuOf = given),
  of: (row: HTMLElement) => menuOf?.(row) ?? null,
};
