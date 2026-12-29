import { memory } from './repository.ts';
import { PRIVATE, siteOf } from './sites.ts';

export function isPrivate(app: string, title: string | undefined) {
  const { never } = memory();
  return never.includes(app) || never.includes(siteOf(app, title)) || PRIVATE.test(title || '');
}
