import type { StoredPage } from './types.ts';

export const frameAddress = (page: StoredPage, more: string) =>
  `http://127.0.0.1:${process.env.BROK_PORT || 8799}/brok/app/page-frame?id=${page.id}&v=${page.v}${more}`;
