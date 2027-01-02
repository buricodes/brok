import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { closedParts, mainPart } from '../../backend/src/modules/mac/page/mainPart.ts';
import { toMarkdown } from '../../backend/src/modules/mac/page/toMarkdown.ts';
import { markdownToHtml, markdownToText } from '../../backend/src/modules/mac/job/markdown.ts';

const words = (text, box) => ({ role: 'StaticText', text, ...(box ? { box } : {}) });
const group = (...kids) => ({ role: 'Group', kids });
const link = (text, url) => ({ role: 'Link', url, about: text, kids: [words(text)] });
const page = (...kids) => ({ role: 'WebArea', kids });

const PLAN = `# Garden notes

A small **sunny** corner with *shade*. Read the [full guide](https://example.com/guide?a=1) first, then run \`npm start\`.

## What to plant

- Beans first
- Needs [mint](https://example.com/mint)
  - Green
  - Black

1. Open the gate
2. Dig once

### Scores

| Idea | Score |
| --- | --- |
| Raised beds | 12 |
| Herb wall \\| extra | 4 |

Water it well.

\`\`\`
const a = 1;
if (a) {
  go();
}
\`\`\`

---

Day 23

windy

Day 24

calm

**See the sizes for each bed**

**More links**

*(Picture: Garden drawing)*

Line one${'  '}
line two \\*stars\\* and 1. not a list

The very last line.`;

test('a page as the browser gives it becomes clean Markdown, without the site around it', () => {
  const { root, url } = JSON.parse(fs.readFileSync(new URL('page-tree.json', import.meta.url), 'utf8'));
  const main = mainPart(root);
  assert.equal(toMarkdown(main, main.url || url), PLAN);
  assert.deepEqual(closedParts(main), ['See the sizes for each bed', 'More links']);
});

test('menus of a site are left out, a header with the title stays', () => {
  const site = page(
    { role: 'Group', kind: 'LandmarkNavigation', kids: [link('Home', 'https://a.example/')] },
    { role: 'Group', kind: 'LandmarkBanner', kids: [{ role: 'Heading', level: 1, kids: [words('News')] }] },
    group(words('One story')),
    { role: 'Group', kind: 'LandmarkContentInfo', kids: [words('All rights')] },
  );
  assert.equal(toMarkdown(site), '# News\n\nOne story');
});

test('words that look like Markdown stay words, and links that run something are only words', () => {
  const written = toMarkdown(
    page(
      group(words('# not a heading')),
      group(words('- not a bullet')),
      group(words('2. not a list')),
      group(link('Press', 'javascript:alert(1)'), words(' and '), link('Here', 'https://a.example/x#part')),
    ),
    'https://a.example/x',
  );
  assert.equal(written, '\\# not a heading\n\n\\- not a bullet\n\n2\\. not a list\n\nPress and Here');
  assert.match(
    markdownToHtml(written),
    /<p># not a heading<\/p><p>- not a bullet<\/p><p>2\. not a list<\/p>/,
  );
});

test('a line break out of view is still a line break, and a wrapped sentence is not', () => {
  const lines = group(words('One', [10, 700, 30, 0]), words('Two', [10, 700, 30, 0]));
  const sentence = group(words('Foot', [10, 700, 30, 0]), words('ball', [40, 700, 30, 0]));
  assert.equal(toMarkdown(page(lines, sentence)), 'One  \nTwo\n\nFootball');
});

test('formatted text keeps tables, code, nested lists and pictures, and never lets code out', () => {
  const html = markdownToHtml(PLAN);
  assert.match(
    html,
    /<ul><li>Beans first<\/li><li>Needs <a href="https:\/\/example\.com\/mint">mint<\/a><ul><li>Green/,
  );
  assert.match(html, /<th>Idea<\/th><th>Score<\/th><\/tr><tr><td>Raised beds<\/td><td>12<\/td>/);
  assert.match(html, /<td>Herb wall \| extra<\/td>/);
  assert.match(html, /<pre><code>const a = 1;\nif \(a\) \{\n {2}go\(\);\n\}<\/code><\/pre><hr>/);
  assert.equal(
    markdownToHtml('[x](https://a.example/"onclick="y) <script>'),
    '<p><a href="https://a.example/&quot;onclick=&quot;y">x</a> &lt;script&gt;</p>',
  );
  assert.match(
    markdownToText(PLAN),
    /^Garden notes\n[\s\S]*full guide \(https:\/\/example\.com\/guide\?a=1\)/,
  );
});

test('to do lists become real checkboxes only where they are kept', () => {
  const list = '- [ ] Milk\n- [x] **Bread**\n- [link](https://a.example)';
  assert.equal(
    markdownToHtml(list, { hasCheckboxes: true }),
    '<ul class="contains-task-list"><li class="task-list-item"><input type="checkbox"> Milk</li><li class="task-list-item"><input type="checkbox" checked> <b>Bread</b></li><li><a href="https://a.example">link</a></li></ul>',
  );
  assert.match(markdownToHtml(list), /<li>\[ \] Milk<\/li><li>\[x\] <b>Bread<\/b><\/li>/);
});

test('long and broken text does not freeze it', () => {
  const started = Date.now();
  for (const hard of ['[', '*a ', '`', '![', '|', '\\', '(', '- ', '   ', '[a](https:', '**', '| - '])
    for (const write of [markdownToHtml, markdownToText]) write(hard.repeat(30_000));
  for (const hard of ['*[`<', '   ', ' \n']) toMarkdown(page(group(words('a' + hard.repeat(30_000) + 'b'))));
  assert.ok(Date.now() - started < 3000, `${Date.now() - started} ms`);
});
