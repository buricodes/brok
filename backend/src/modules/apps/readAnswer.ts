import { Vision } from '../computers/index.ts';
import { savePicture } from './repository.ts';
import type { ToolAnswer, ToolContent } from './types.ts';

const LONGEST_ANSWER = 60_000;
const LONGEST_FAULT = 4000;
const PICTURE_ENDINGS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export function readAnswer(botId: string, answer: ToolAnswer | undefined) {
  const words: string[] = [];
  const pictures: string[] = [];
  const addPicture = ({ mimeType, data }: ToolContent) => {
    const ending = PICTURE_ENDINGS[mimeType!];
    if (ending) pictures.push(savePicture(botId, Buffer.from(data!, 'base64'), ending));
    else words.push('(a picture Brok cannot show)');
  };
  for (const part of answer?.content || []) {
    if (part.type === 'text' && typeof part.text === 'string') words.push(part.text);
    if (part.type === 'image' && part.data) addPicture(part);
    if (part.type === 'resource' && part.resource?.text) words.push(part.resource.text);
    if (part.type === 'resource_link') words.push(`${part.name || ''} ${part.uri || ''}`);
  }
  const fallback = answer?.structuredContent ? JSON.stringify(answer.structuredContent) : 'Done.';
  const said = words.join('\n').replaceAll('[[image:', '[ [image:') || fallback;
  if (answer?.isError) throw new Error(said.slice(0, LONGEST_FAULT));
  const shown =
    said.length > LONGEST_ANSWER
      ? said.slice(0, LONGEST_ANSWER) + '\n(cut short here, ask for less at a time)'
      : said;
  return [shown, ...pictures.map(Vision.imageMarker)].join('\n');
}
