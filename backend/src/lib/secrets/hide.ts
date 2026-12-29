import { worthHiding } from './known.ts';
import { HIDDEN, hideShapes } from './shapes.ts';

const PICTURE_DATA = new Set(['data', 'base64']);

const waysToWrite = (secret: string) => [
  secret,
  JSON.stringify(secret).slice(1, -1),
  encodeURIComponent(secret),
  Buffer.from(secret).toString('base64').replace(/=+$/, ''),
];

export function hideSecrets(given: string, known: string[] = []) {
  const written = [...new Set(known.filter(worthHiding).flatMap(waysToWrite))].sort(
    (one, other) => other.length - one.length,
  );
  return hideShapes(written.reduce((text, secret) => text.replaceAll(secret, HIDDEN), given));
}

export function hideInside<Value>(given: Value, known: string[] = []): Value {
  if (typeof given === 'string') return hideSecrets(given, known) as Value;
  if (Array.isArray(given)) return given.map(part => hideInside(part, known)) as Value;
  if (!given || typeof given !== 'object') return given;
  return Object.fromEntries(
    Object.entries(given).map(([name, value]) => [
      name,
      PICTURE_DATA.has(name) && typeof value === 'string' ? value : hideInside(value, known),
    ]),
  ) as Value;
}
