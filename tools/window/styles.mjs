import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const LARGEST_SCALE = 200;

const unescaped = name => name.replace(/\\(.)/g, '$1');

export function classesIn(css) {
  const start = css.indexOf('@layer utilities{');
  if (start < 0) return [];
  const found = css.slice(start).matchAll(/\.(-?[a-z_](?:[\w-]|\\.)*)(?=[^{}]*\{)/gi);
  return [...new Set([...found].map(match => unescaped(match[1])))];
}

export function namesUsedTwice(theme) {
  const namesOf = kind =>
    [...theme.matchAll(new RegExp(`--${kind}-([\\w-]+?):`, 'g'))].map(match => match[1]);
  const sizes = new Set(namesOf('text').filter(name => !name.includes('--')));
  return namesOf('color').filter(name => sizes.has(name));
}

export const hugeScales = names =>
  names.filter(name => Number(/(?:^|:)scale-(?:[xyz]-)?(\d+)!?$/.exec(name)?.[1]) > LARGEST_SCALE);

function stopFor(names, problem) {
  if (!names.length) return;
  console.error(`${problem}: ${names.join(', ')}`);
  process.exit(1);
}

if (process.argv[1] === import.meta.filename) {
  const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
  stopFor(
    hugeScales(classesIn(read('backend/public/web/brok.css'))),
    'These make something several times bigger, write scale-[0.985] for 98.5%',
  );
  stopFor(
    namesUsedTwice(read('frontend/src/app/theme.css')),
    'These names are a colour and a text size at once',
  );
}
