import { callBrok, pictureFromBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { pictureAddress } from '@/lib/safeAddress.ts';
import { uploadFile } from '@/lib/uploadFile.ts';
import { markedCopy } from './markedCopy.ts';
import type { Sheet } from './sheet.ts';

const LONGEST_NAME = 40;
export const NOT_SENT = 'It could not be sent. Try again.';

export interface MarkedPicture {
  agentId: string;
  address: string;
  name: string;
  sheet: Sheet;
}

function pathOf(address: string) {
  if (!URL.canParse(address, location.href)) return '';
  const { pathname, searchParams } = new URL(address, location.href);
  return pathname === '/brok/app/file' ? (searchParams.get('path') ?? '') : '';
}

const shortName = (name: string) =>
  name
    .replace(/\.[a-z0-9]+$/i, '')
    .replace(/[^\w -]+/g, ' ')
    .trim()
    .slice(0, LONGEST_NAME) || 'picture';

async function save(agentId: string, file: Blob, name: string) {
  const { path } = await uploadFile(agentId, new File([file], name), NOT_SENT);
  return path;
}

async function saveOriginal(agentId: string, address: string, name: string) {
  const picture = await pictureFromBrok(pictureAddress(address));
  if (!picture) throw new Error(NOT_SENT);
  return save(agentId, picture, name);
}

function wordsFor({ marks, all }: Sheet, original: string) {
  const wishes = [...marks.map(({ text }, place) => `${place + 1}. ${text.trim()}`), all.trim()];
  const places = marks
    .map(({ x, y }, place) => `${place + 1} at ${Math.round(x * 100)}%, ${Math.round(y * 100)}%`)
    .join('; ');
  const aboutMarks = places
    ? `The attached copy shows my marks in pink with their numbers. From the left and the top they are: ${places}. `
    : '';
  return `${wishes.filter(Boolean).join('\n')}\n\n(Picture marks: change the picture at ${original}. ${aboutMarks}Make a new version with generate_image, with reference set to that path. Keep everything I did not mention as it is, leave my marks out of the result, and send me the new picture here.)`;
}

export async function sendMarks(
  { agentId, address, name, sheet }: MarkedPicture,
  onReady: () => void = () => undefined,
) {
  const short = shortName(name);
  const ending = /^data:image\/(png|webp|gif)/.exec(address)?.[1] ?? 'jpg';
  const original = pathOf(address) || (await saveOriginal(agentId, address, `${short}.${ending}`));
  const markedName = `${short}, marked.png`;
  const hasMarks = sheet.marks.length > 0;
  const shown = hasMarks ? await save(agentId, await markedCopy(address, sheet.marks), markedName) : original;
  onReady();
  await callBrok(
    'send',
    {
      agentId,
      text: wordsFor(sheet, original),
      attachments: [{ path: shown, name: hasMarks ? markedName : name }],
    },
    doneSchema,
  );
}
