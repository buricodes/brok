import { expect, test } from 'vitest';
import { LINE, matchLine } from './line.ts';

const whole = LINE.join(' ');

test('hears the whole line, whatever the capitals and full stops', () => {
  expect(matchLine(whole.toUpperCase())).toEqual({ hits: LINE.length, upTo: LINE.length });
});

test('forgives the ways Brok is misheard, and "what\'s"', () => {
  const said = whole.replace('Brok', 'Brook').replace('what is', "what's");
  expect(matchLine(said).upTo).toBe(LINE.length);
});

test('lights up to the last word that was heard, over a missed one', () => {
  expect(matchLine(`${LINE[0]} ${LINE[2]}`)).toEqual({ hits: 2, upTo: 3 });
});

test('something else counts for nothing', () => {
  expect(matchLine('one two three')).toEqual({ hits: 0, upTo: 0 });
  expect(matchLine('')).toEqual({ hits: 0, upTo: 0 });
});
