import { queryOptions } from '@tanstack/react-query';
import {
  archiveSchema,
  fileFactsAnswerSchema,
  savedFilesSchema,
  tableSchema,
  type FileFacts,
  type FileKind,
} from '@shared/chatFiles.ts';
import { callBrok } from './api.ts';
import { counted } from './counted.ts';
import { sizeInWords } from './files.ts';

const FRESH_MS = 60_000;
const COUNTED: Record<FileKind, [one: string, many: string] | null> = {
  table: ['row', 'rows'],
  pdf: ['page', 'pages'],
  page: null,
  archive: ['file', 'files'],
  other: null,
};

export const factsQuery = (place: string) =>
  queryOptions({
    queryKey: ['file-facts', place],
    queryFn: async () => (await callBrok('file-facts', { place }, fileFactsAnswerSchema)).facts,
    staleTime: FRESH_MS,
  });
export const tableQuery = (place: string) =>
  queryOptions({
    queryKey: ['file-table', place],
    queryFn: () => callBrok('file-table', { place }, tableSchema),
    staleTime: FRESH_MS,
  });
export const archiveQuery = (place: string) =>
  queryOptions({
    queryKey: ['file-archive', place],
    queryFn: () => callBrok('file-archive', { place }, archiveSchema),
    staleTime: FRESH_MS,
  });

export const saveFiles = (places: string[]) => callBrok('files-save', { places }, savedFilesSchema);
export const saveEntries = (place: string, ids?: number[]) =>
  callBrok('archive-save', { place, ids }, savedFilesSchema);

export const lookAddress = (place: string, isLarge = false) =>
  `/brok/app/look?path=${encodeURIComponent(place)}${isLarge ? '&large' : ''}`;
export const pageAddress = (place: string) => `/brok/app/html-frame?path=${encodeURIComponent(place)}`;
export const iconAddress = (place: string) => `/brok/app/file-icon?path=${encodeURIComponent(place)}`;

export function countInWords({ kind, count }: FileFacts) {
  const words = COUNTED[kind];
  return words && count !== null ? counted(count, ...words) : '';
}
export const shortFacts = (facts: FileFacts) => countInWords(facts) || sizeInWords(facts.size);
