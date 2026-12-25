import type { Reason } from '../types.ts';

type Details = { ids?: string[]; me?: string };

export const GONE = 'The post was deleted, or you may no longer see it.';
export const DROPPED = 'The connection dropped while posting.';

export class PostStopped extends Error {
  declare why: Reason;
  declare text: string;
  declare ids?: string[];
  declare me?: string;
  constructor(why: Reason, text: string, details: Details = {}) {
    super(text);
    this.why = why;
    this.text = text;
    Object.assign(this, details);
  }
}
