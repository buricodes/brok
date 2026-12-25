import * as Changes from './changes/index.ts';
import { short } from './texts.ts';
import type { Choosable, Condition, Described } from './types.ts';

const VALUE_LENGTH = 200;
const SHORT_PART = 60;
const A_BIT_LESS = 0.92;
const MOSTLY_NUMBER = /^\D{0,12}[\d.,]+\D{0,24}$/;

function money(value: unknown, like?: string) {
  const sign = /[£$€¥₹₩₺₽]/.exec(like || '')?.[0];
  return sign ? `${sign}${Number(value).toLocaleString('en-GB')}` : String(value);
}

export function sayCond({ is, value }: Condition, thing: Partial<Described> = {}): string {
  const text = thing.text ?? thing.seen?.text;
  const isPrice = Changes.isMoney(text ?? '');
  const sentences: Record<string, string> = {
    any: 'It changes at all',
    big: 'Something big changes',
    lower: isPrice ? 'It gets cheaper' : 'It goes down',
    higher: isPrice ? 'It gets dearer' : 'It goes up',
    below: `It is under ${money(value, text)}`,
    above: `It is over ${money(value, text)}`,
    has: `It says “${short(value, 40)}”`,
    lacks: `It no longer says “${short(value, 40)}”`,
    new: thing.kind === 'email' ? 'A new email arrives' : 'Something new appears',
  };
  return sentences[is]!;
}

export const withWords = (conds: Condition[], thing: Partial<Described>) =>
  conds.map(cond => ({ ...cond, say: sayCond(cond, thing) }));

function aBitUnder(number: number) {
  const digits = Math.floor(Math.log10(Math.max(1, Math.abs(number))));
  const step = 10 ** Math.max(0, digits - 1);
  return Math.max(0, Math.floor((number * A_BIT_LESS) / step) * step);
}

function numberConds(number: number): Condition[] {
  const under = aBitUnder(number);
  const below = under && under < number ? [{ is: 'below', value: under }] : [];
  return [{ is: 'lower' }, ...below, { is: 'higher' }, { is: 'any' }];
}

export function condsFor({ kind, items, part, text = '' }: Choosable): Condition[] {
  if (kind === 'email') return [{ is: 'new' }];
  if (items) return [{ is: 'new' }, { is: 'any' }];
  if (!part) return [{ is: 'any' }, { is: 'big' }];
  const number = Changes.numberIn(text);
  if (number !== null && (Changes.isMoney(text) || MOSTLY_NUMBER.test(text))) return numberConds(number);
  return [{ is: 'any' }, ...(text && text.length <= SHORT_PART ? [{ is: 'lacks', value: text }] : [])];
}

export const isSameCond = (one: Condition, other: Condition) =>
  one.is === other.is && String(one.value ?? '') === String(other.value ?? '');

export const needsValue = (is: string) => Changes.NEEDS_VALUE.includes(is);

export function toCondition(is: string, value?: string | number): Condition {
  if (!Changes.CONDS.includes(is)) throw new Error('Unknown choice');
  if (!needsValue(is)) return { is };
  if (is === 'below' || is === 'above') {
    const number = typeof value === 'number' ? value : Changes.numberIn(String(value ?? ''));
    if (!Number.isFinite(number)) throw new Error('Type a number, such as 900.');
    return { is, value: number! };
  }
  const words = String(value ?? '')
    .trim()
    .slice(0, VALUE_LENGTH);
  if (!words) throw new Error('Type the words to look for.');
  return { is, value: words };
}
