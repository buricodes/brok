const START_LENGTH = 16;
const PICTURES: [start: RegExp, type: string][] = [
  [/^\x89PNG/, 'image/png'],
  [/^\xff\xd8\xff/, 'image/jpeg'],
  [/^GIF8/, 'image/gif'],
  [/^RIFF....WEBP/s, 'image/webp'],
  [/^....ftypavi[fs]/s, 'image/avif'],
  [/^\x00\x00\x01\x00/, 'image/x-icon'],
];

export function pictureType(body: Buffer) {
  const start = body.subarray(0, START_LENGTH).toString('latin1');
  return PICTURES.find(([pattern]) => pattern.test(start))?.[1] || '';
}
