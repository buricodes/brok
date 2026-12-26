import type { PreparedMail } from './types.ts';

export const textOf = ({ body, signature }: PreparedMail) =>
  signature?.trim() ? `${body.trimEnd()}\n\n${signature.trim()}` : body;
