import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import * as WebRead from '../../backend/src/modules/webRead/index.ts';

const same = useRecording(path.join(import.meta.dirname, 'pages.json'));
const html = fs.readFileSync(path.join(import.meta.dirname, 'shop.html'), 'utf8');
const doc = WebRead.parse(html);
const PLACES = ['', '#price', '#main>ul:1>li:2', 'body>div:1', 'body>footer:1>p:9', '#gone', '#item-12345'];
const LOOKS = [
  ['#price', 'span.price'],
  ['#price', 'span.old-price', true],
  ['#gone', 'span.price.sale', true],
  ['#gone', 'p.twice'],
  ['#main>p:1', 'p', false],
  ['#main>p:1', 'p', true],
  ['', 'p'],
  ['#main>meta:1', 'meta@price'],
];

test('the words of a page, without what is hidden', () => {
  same('whole page', WebRead.textOf(WebRead.at(doc, '')));
  same('a page without a body', WebRead.textOf(WebRead.at(WebRead.parse('<p>Only <b>this</b></p>'), '')));
  same('tidy', WebRead.tidy('  a\u200b  b \n\n \u00adc\n'));
});

test('places on a page', () => {
  for (const place of PLACES) {
    const node = WebRead.at(doc, place);
    same(`at ${place}`, node && [WebRead.textOf(node), WebRead.sigOf(node), WebRead.pathOf(doc, node)]);
  }
});

test('a part is found again when the page moved', () => {
  for (const [place, look, wasNumber] of LOOKS) {
    const node = WebRead.locate(doc, place, look, wasNumber);
    same(`${place} ${look} ${wasNumber}`, node && [WebRead.pathOf(doc, node), WebRead.textOf(node)]);
  }
});

test('the parts a person can pick', () => {
  same('parts', WebRead.partsOf(doc));
  const long = WebRead.parse(`<body>${'<p>One</p>'.repeat(3)}${html}${'x'.repeat(5)}</body>`);
  same('few parts', WebRead.partsOf(long, 1));
});

test('titles and passwords', () => {
  same('og title', WebRead.titleOf(doc));
  same('plain title', WebRead.titleOf(WebRead.parse(`<title> A \n title${'!'.repeat(200)}</title>`)));
  same('no title', WebRead.titleOf(WebRead.parse('<p>x</p>')));
  same('no password', WebRead.asksPassword(doc));
  same('a password', WebRead.asksPassword(WebRead.parse('<form><input type="password"></form>')));
});
